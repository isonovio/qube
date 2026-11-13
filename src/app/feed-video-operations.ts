import type { Storage } from "../storage/access.ts";
import type { BilibiliUp, BilibiliUpStatus } from "../../integrations/bilibili/models/feed.ts";
import { fetchFeedVideos, type FeedVideoPage } from "../../integrations/bilibili/api/feed-videos.ts";
import { reconcileVideoSnapshot, saveItemWithAccess } from "./item-operations.ts";

export async function applyFeedVideos(storage: Storage, feedId: string, revision: number, page: FeedVideoPage): Promise<void> {
    await storage.write(async (access) => {
        const status = await access.loadFeedPreferences(feedId) as BilibiliUpStatus | null;
        if (!status?.followed) throw new Error("This feed is no longer followed.");
        if ((status.videosRevision ?? 0) !== revision) throw new Error("Feed videos changed during loading. Try again.");
        const previous = page.page === 1 ? undefined : status.videoCursor;
        if (page.page !== 1 && (!previous || previous.nextPage !== page.page || previous.total !== page.total)) {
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
            videoCursor: { nextPage: page.hasMore ? page.page + 1 : null, total: page.total, seenIds: [...seenIds] },
        };
        await access.saveFeedPreferences(next);
    });
}

export async function loadFeedVideos(storage: Storage, feedId: string, latest: boolean): Promise<number> {
    const { record, status } = await storage.read(async (access) => ({
        record: await access.loadFeed(feedId),
        status: await access.loadFeedPreferences(feedId) as BilibiliUpStatus | null,
    }));
    if (!record || !("type" in record.data) || record.data.type !== "bilibili_up") throw new Error("This Bilibili feed is not saved.");
    const feed = record.data as BilibiliUp;
    if (!status?.followed) throw new Error("This feed is no longer followed.");
    const page = latest ? 1 : status.videoCursor?.nextPage;
    if (!page) throw new Error("No older page to load. Load latest videos first.");
    const result = await fetchFeedVideos(feed, page);
    await applyFeedVideos(storage, feed.id, status.videosRevision ?? 0, result);
    return result.videos.length;
}
