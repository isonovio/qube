import type { Storage } from "../storage/access.ts";
import type { BilibiliUp, BilibiliUpStatus } from "../../integrations/bilibili/models/feed.ts";
import { fetchFeedVideos, createFeedVideoLoader, type FeedVideoPage } from "../../integrations/bilibili/api/feed-videos.ts";
import { reconcileVideoSnapshot, saveItemWithAccess } from "./item-operations.ts";

export async function applyFeedVideos(storage: Storage, feedId: string, revision: number, page: FeedVideoPage, refresh?: { headIds: string[] | null }): Promise<void> {
    await storage.write(async (access) => {
        const status = await access.loadFeedPreferences(feedId) as BilibiliUpStatus | null;
        if (!status?.followed) throw new Error("This feed is no longer followed.");
        if ((status.videosRevision ?? 0) !== revision) throw new Error("Feed videos changed during loading. Try again.");
        const previous = page.page === 1 || refresh ? undefined : status.videoCursor;
        if (!refresh && page.page !== 1 && (!previous || previous.nextPage !== page.page || previous.total !== page.total || (previous.pageSize ?? 30) !== (page.pageSize ?? 30))) {
            throw new Error("The upload list changed. Load latest videos to restart pagination.");
        }
        const seenIds = new Set(previous?.seenIds ?? []);
        for (const snapshot of page.videos) {
            if (seenIds.has(snapshot.id)) throw new Error("The upload list shifted or repeated. Load latest videos to restart pagination.");
            if (!snapshot.creators.some((creator) => creator.id === feedId)) throw new Error("Video does not belong to this feed.");
            seenIds.add(snapshot.id);
            await saveItemWithAccess(access, snapshot.id, (item, itemStatus) => reconcileVideoSnapshot(item, itemStatus, snapshot));
        }
        const next: BilibiliUpStatus = {
            ...status,
            videosRevision: revision + 1,
            videosFetchedAt: Date.now(),
            ...(refresh ? { videoHeadIds: refresh.headIds ?? status.videoHeadIds } : {
                videoCursor: { pageSize: page.pageSize ?? 30, nextPage: page.hasMore ? page.page + 1 : null, total: page.total, seenIds: [...seenIds] },
                videoHeadIds: page.page === 1 ? page.videos.map((video) => video.id) : status.videoHeadIds,
            }),
        };
        await access.saveFeedPreferences(next);
    });
}

export async function loadFeedVideos(storage: Storage, feedId: string, latest: boolean, fetchPage: typeof fetchFeedVideos = fetchFeedVideos): Promise<number> {
    const { record, status } = await storage.read(async (access) => ({
        record: await access.loadFeed(feedId),
        status: await access.loadFeedPreferences(feedId) as BilibiliUpStatus | null,
    }));
    if (!record || !("type" in record.data) || record.data.type !== "bilibili_up") throw new Error("This Bilibili feed is not saved.");
    const feed = record.data as BilibiliUp;
    if (!status?.followed) throw new Error("This feed is no longer followed.");
    const page = latest ? 1 : status.videoCursor?.nextPage;
    if (!page) throw new Error("No older page to load. Load latest videos first.");
    const result = await fetchPage(feed, page, latest ? 50 : status.videoCursor?.pageSize ?? 30);
    await applyFeedVideos(storage, feed.id, status.videosRevision ?? 0, result);
    return result.videos.length;
}

export async function loadAllFeedVideos(
    storage: Storage,
    feedId: string,
    onPage: (loaded: number) => Promise<void>,
    shouldStop: () => boolean,
): Promise<void> {
    const fetchPage = createFeedVideoLoader();
    let latest = true;
    let loaded = 0;
    while (!shouldStop()) {
        loaded += await loadFeedVideos(storage, feedId, latest, fetchPage);
        latest = false;
        await onPage(loaded);
        const status = await storage.read((access) => access.loadFeedPreferences(feedId)) as BilibiliUpStatus;
        if (!status.videoCursor?.nextPage || shouldStop()) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}

export async function refreshFeedVideos(
    storage: Storage,
    feedId: string,
    onPage: (loaded: number) => Promise<void>,
    shouldStop: () => boolean,
): Promise<void> {
    const { record, status } = await storage.read(async (access) => ({
        record: await access.loadFeed(feedId),
        status: await access.loadFeedPreferences(feedId) as BilibiliUpStatus | null,
    }));
    if (!record || !("type" in record.data) || record.data.type !== "bilibili_up" || !status?.followed) return;
    const fetchPage = createFeedVideoLoader();
    const boundary = new Set(status.videoHeadIds ?? status.videoCursor?.seenIds ?? []);
    const seen = new Set<string>();
    let headIds: string[] = [];
    let total: number | undefined;
    let revision = status.videosRevision ?? 0;
    for (let page = 1; !shouldStop(); page++) {
        const result = await fetchPage(record.data as BilibiliUp, page);
        if (shouldStop()) return;
        if (total !== undefined && result.total !== total) throw new Error("The upload list changed during refresh. Retry refresh.");
        total = result.total;
        const ids = result.videos.map((video) => video.id);
        if (ids.some((id) => seen.has(id))) throw new Error("The upload list repeated during refresh. Retry refresh.");
        for (const id of ids) seen.add(id);
        if (page === 1) headIds = ids;
        const done = boundary.size === 0 || ids.some((id) => boundary.has(id)) || !result.hasMore;
        await applyFeedVideos(storage, feedId, revision++, result, !status.videoCursor && page === 1 && boundary.size === 0 ? undefined : { headIds: done ? headIds : null });
        await onPage(seen.size);
        if (done || shouldStop()) return;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
