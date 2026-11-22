import type { Library } from "#src/data/library/library.ts";
import { type FeedKey, feedKey } from "#src/data/models/feed.ts";
import { fetchFeedVideos } from "#integrations/bilibili/api/adapters/feed-videos/page.ts";
import { uploadPageSize } from "#integrations/bilibili/data/models/feed.ts";
import { savedFeed } from "#integrations/bilibili/data/queries/feed.ts";
import { applyFeedVideos } from "#integrations/bilibili/data/updates/feed-video.ts";

export async function loadFeedVideos(library: Library, key: FeedKey, latest: boolean, fetchPage: typeof fetchFeedVideos = fetchFeedVideos): Promise<number> {
    await library.ready();
    const record = savedFeed(library, key);
    const status = record?.status;
    if (!record) throw new Error("This Bilibili feed is not saved.");
    const feed = record;
    if (!status?.followed) throw new Error("This feed is no longer followed.");
    const page = latest ? 1 : status.uploads.history?.nextPage;
    if (!page) throw new Error("No older page to load. Load latest videos first.");
    const result = await fetchPage(feed, page, latest || !status.uploads.history ? uploadPageSize : status.uploads.history.pageSize);
    await applyFeedVideos(library, feedKey(feed.identity), status.uploads.revision, result);
    return result.videos.length;
}
