import { fetchFeedVideos } from "../../../api/adapters/feed-videos/page.ts";
import type { FeedVideosAccess } from "../../../data/access/feed-videos.ts";

export async function loadFeedVideos(access: FeedVideosAccess, feedId: string, latest: boolean, fetchPage: typeof fetchFeedVideos = fetchFeedVideos): Promise<number> {
    const record = await access.loadFeed(feedId);
    const status = record?.status;
    if (!record) throw new Error("This Bilibili feed is not saved.");
    const feed = record.feed;
    if (!status?.followed) throw new Error("This feed is no longer followed.");
    const page = latest ? 1 : status.videoCursor?.nextPage;
    if (!page) throw new Error("No older page to load. Load latest videos first.");
    const result = await fetchPage(feed, page, latest ? 50 : (status.videoCursor?.pageSize ?? 30));
    await access.applyPage(feed.id, status.videosRevision ?? 0, result);
    return result.videos.length;
}
