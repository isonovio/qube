import { fetchAccount, type BilibiliSession } from "../apis/account.ts";
import { UnknownAccountError } from "./account-history.ts";
import { fetchDynamicsPage } from "./dynamics-page.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { VideoSnapshot } from "../models/video-refresh.ts";

export interface DynamicsAccess {
    loadAccountStatus(
        account: BilibiliSession,
    ): Promise<BilibiliAccountStatus | null>;
    applyUpdates(
        status: BilibiliAccountStatus,
        videos: VideoSnapshot[],
    ): Promise<void>;
}

export async function refreshDynamics(
    access: DynamicsAccess,
    onPage: (loaded: number) => Promise<void>,
    shouldStop: () => boolean,
    maxPages: number = 50,
): Promise<void> {
    if (shouldStop()) return;
    const now = Date.now();
    const since = now - 7 * 24 * 60 * 60000;
    const account = await fetchAccount();
    let status = await access.loadAccountStatus(account);
    if (!status) throw new UnknownAccountError(account);
    let loaded = 0;
    let pages = 0;
    while (!shouldStop()) {
        const update =
            status.dynamicsUpdate ??
            (status.dynamicsEndAt === undefined || status.dynamicsEndAt < now
                ? {
                      mode: "recent" as const,
                      endAt: now,
                      targetAt: status.dynamicsEndAt ?? since,
                      oldestAt: now,
                      offset: null,
                      seenOffsets: [],
                  }
                : (status.dynamicsStartAt ?? now) > since &&
                    status.dynamicsOlderOffset !== null
                  ? {
                        mode: "older" as const,
                        endAt: status.dynamicsEndAt,
                        targetAt: since,
                        oldestAt: status.dynamicsStartAt ?? now,
                        offset: status.dynamicsOlderOffset ?? null,
                        seenOffsets: [],
                    }
                  : null);
        if (!update) return;
        if (pages >= maxPages || Date.now() - now >= 60000) {
            throw new Error(
                "Dynamics refresh paused at its work limit. Saved progress will continue on the next refresh.",
            );
        }
        const before = await fetchAccount();
        if (before.id !== account.id)
            throw new Error(
                "The Bilibili account changed during dynamics refresh.",
            );
        if (!(await access.loadAccountStatus(before)))
            throw new UnknownAccountError(before);
        const page = await fetchDynamicsPage(update.offset);
        const after = await fetchAccount();
        if (after.id !== account.id)
            throw new Error(
                "The Bilibili account changed. This dynamics page was not saved.",
            );
        if (!(await access.loadAccountStatus(after)))
            throw new UnknownAccountError(after);
        if (shouldStop()) return;
        if (page.ids.length && page.latestActivityAt === null) {
            throw new Error(
                "Bilibili returned dynamics without usable dates. Coverage was not advanced; retry refresh.",
            );
        }
        const oldestAt = Math.min(
            update.oldestAt,
            ...page.videos.map((video) => video.activityAt ?? update.oldestAt),
        );
        const done =
            page.nextOffset === null ||
            (page.latestActivityAt !== null &&
                page.latestActivityAt < update.targetAt);
        if (
            !done &&
            (page.nextOffset === update.offset ||
                update.seenOffsets.includes(page.nextOffset!))
        ) {
            throw new Error(
                "Bilibili repeated dynamics pagination. Coverage was not advanced.",
            );
        }
        const expandsStart =
            update.mode === "older" || status.dynamicsStartAt === undefined;
        const next: BilibiliAccountStatus = {
            ...status,
            revision: status.revision + 1,
            dynamicsUpdate: done
                ? undefined
                : {
                      ...update,
                      oldestAt,
                      offset: page.nextOffset,
                      seenOffsets: [...update.seenOffsets, page.nextOffset!],
                  },
            ...(done
                ? {
                      dynamicsEndAt:
                          update.mode === "recent"
                              ? update.endAt
                              : status.dynamicsEndAt,
                      dynamicsStartAt: expandsStart
                          ? Math.min(oldestAt, update.targetAt)
                          : status.dynamicsStartAt,
                      dynamicsOlderOffset: expandsStart
                          ? page.nextOffset
                          : status.dynamicsOlderOffset,
                  }
                : {}),
        };
        await access.applyUpdates(next, page.videos);
        status = next;
        pages++;
        loaded += page.videos.length;
        await onPage(loaded);
        if (shouldStop()) return;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
