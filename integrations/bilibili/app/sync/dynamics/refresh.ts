import { fetchDynamicsPage } from "../../../api/adapters/dynamics/page.ts";
import { fetchAccount } from "../../../api/endpoints/account.ts";
import type { DynamicsAccess } from "../../../data/access/dynamics.ts";
import type { BilibiliAccountStatus } from "../../../data/models/account.ts";
import { accountIdentity } from "../../../data/models/account.ts";
import { UnknownAccountError } from "../../accounts/unknown-account.ts";

export async function refreshDynamics(access: DynamicsAccess, onPage: (loaded: number) => Promise<void>, shouldStop: () => boolean, maxPages: number = 50): Promise<void> {
    if (shouldStop()) return;
    const now = Date.now();
    const since = now - 7 * 24 * 60 * 60000;
    const account = await fetchAccount();
    let status = await access.loadAccountStatus(accountIdentity(account.id));
    if (!status) throw new UnknownAccountError(account);
    let loaded = 0;
    let pages = 0;
    while (!shouldStop()) {
        const update =
            status.dynamics.pending ??
            (status.dynamics.coverage?.endAt === undefined || status.dynamics.coverage?.endAt < now
                ? {
                      mode: "recent" as const,
                      endAt: now,
                      targetAt: status.dynamics.coverage?.endAt ?? since,
                      oldestAt: now,
                      offset: null,
                      seenOffsets: [],
                  }
                : (status.dynamics.coverage?.startAt ?? now) > since && status.dynamics.coverage?.olderOffset !== null
                  ? {
                        mode: "older" as const,
                        endAt: status.dynamics.coverage?.endAt,
                        targetAt: since,
                        oldestAt: status.dynamics.coverage?.startAt ?? now,
                        offset: status.dynamics.coverage?.olderOffset ?? null,
                        seenOffsets: [],
                    }
                  : null);
        if (!update) return;
        if (pages >= maxPages || Date.now() - now >= 60000) {
            throw new Error("Dynamics refresh paused at its work limit. Saved progress will continue on the next refresh.");
        }
        const before = await fetchAccount();
        if (before.id !== account.id) throw new Error("The Bilibili account changed during dynamics refresh.");
        if (!(await access.loadAccountStatus(accountIdentity(before.id)))) throw new UnknownAccountError(before);
        const page = await fetchDynamicsPage(update.offset);
        const after = await fetchAccount();
        if (after.id !== account.id) throw new Error("The Bilibili account changed. This dynamics page was not saved.");
        if (!(await access.loadAccountStatus(accountIdentity(after.id)))) throw new UnknownAccountError(after);
        if (shouldStop()) return;
        if (page.ids.length && page.latestActivityAt === null) {
            throw new Error("Bilibili returned dynamics without usable dates. Coverage was not advanced; retry refresh.");
        }
        const oldestAt = Math.min(update.oldestAt, ...page.videos.map((video) => video.activityAt ?? update.oldestAt));
        const done = page.nextOffset === null || (page.latestActivityAt !== null && page.latestActivityAt < update.targetAt);
        if (!done && (page.nextOffset === update.offset || update.seenOffsets.includes(page.nextOffset!))) {
            throw new Error("Bilibili repeated dynamics pagination. Coverage was not advanced.");
        }
        const expandsStart = update.mode === "older" || status.dynamics.coverage?.startAt === undefined;
        const next: BilibiliAccountStatus = {
            ...status,
            revision: status.revision + 1,
            dynamics: {
                ...status.dynamics,
                pending: done ? null : { ...update, oldestAt, offset: page.nextOffset, seenOffsets: [...update.seenOffsets, page.nextOffset!] },
                coverage: done
                    ? {
                          ...status.dynamics.coverage,
                          endAt: update.mode === "recent" ? update.endAt : status.dynamics.coverage!.endAt,
                          startAt: expandsStart ? Math.min(oldestAt, update.targetAt) : status.dynamics.coverage!.startAt,
                          olderOffset: expandsStart ? page.nextOffset : status.dynamics.coverage!.olderOffset,
                      }
                    : status.dynamics.coverage,
            },
        };
        await access.applyUpdates(accountIdentity(account.id), next, page.videos);
        status = next;
        pages++;
        loaded += page.videos.length;
        await onPage(loaded);
        if (shouldStop()) return;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
