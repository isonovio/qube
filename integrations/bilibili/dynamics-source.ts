import { fetchAccount, type BilibiliSession } from "./api/account.ts";
import { UnknownAccountError } from "./api/account-history.ts";
import { fetchDynamics } from "./api/dynamics.ts";
import type { BilibiliAccountStatus } from "./models/account.ts";
import type { VideoSnapshot } from "./models/video-refresh.ts";

export interface DynamicsAccess {
    loadAccountStatus(account: BilibiliSession): Promise<BilibiliAccountStatus | null>;
    applyUpdates(status: BilibiliAccountStatus, videos: VideoSnapshot[]): Promise<void>;
}

export async function refreshDynamics(
    access: DynamicsAccess,
    onPage: (loaded: number) => Promise<void>,
    shouldStop: () => boolean,
): Promise<void> {
    if (shouldStop()) return;
    const account = await fetchAccount();
    let status = await access.loadAccountStatus(account);
    if (!status) throw new UnknownAccountError(account);
    const boundary = new Set(status.dynamicsHeadIds ?? []);
    const offsets = new Set<string>();
    const seen = new Set<string>();
    let headIds: string[] | null = null;
    let offset: string | null = null;
    let loaded = 0;
    while (!shouldStop()) {
        const before = await fetchAccount();
        if (before.id !== account.id) throw new Error("The Bilibili account changed during dynamics refresh.");
        if (!await access.loadAccountStatus(before)) throw new UnknownAccountError(before);
        const page = await fetchDynamics(offset);
        const after = await fetchAccount();
        if (after.id !== account.id) throw new Error("The Bilibili account changed. This dynamics page was not saved.");
        if (!await access.loadAccountStatus(after)) throw new UnknownAccountError(after);
        if (shouldStop()) return;
        headIds ??= page.ids;
        const done = boundary.size === 0 || page.ids.some((id) => boundary.has(id)) || page.nextOffset === null;
        if (!done && (page.ids.some((id) => seen.has(id)) || (page.nextOffset && offsets.has(page.nextOffset)))) {
            throw new Error("Bilibili repeated dynamics pagination. Retry refresh.");
        }
        for (const id of page.ids) seen.add(id);
        const next: BilibiliAccountStatus = {
            ...status, revision: status.revision + 1,
            dynamicsHeadIds: done ? headIds : status.dynamicsHeadIds,
            dynamicsFetchedAt: done ? Date.now() : status.dynamicsFetchedAt,
        };
        await access.applyUpdates(next, page.videos);
        status = next;
        loaded += page.videos.length;
        await onPage(loaded);
        if (done || shouldStop()) return;
        offset = page.nextOffset;
        if (offset) offsets.add(offset);
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
