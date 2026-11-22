import type { Library } from "#src/data/library/library.ts";
import type { FeedKey } from "#src/data/models/feed.ts";
import type { ItemKey } from "#src/data/models/item.ts";
import { createFeedVideoLoader } from "#integrations/bilibili/api/adapters/feed-videos/page.ts";
import { pauseBetweenPages } from "#integrations/bilibili/app/sync/pause.ts";
import { uploadPageSize } from "#integrations/bilibili/data/models/feed.ts";
import { videoKey } from "#integrations/bilibili/data/models/video.ts";
import { savedFeed } from "#integrations/bilibili/data/queries/feed.ts";
import { applyFeedVideos } from "#integrations/bilibili/data/updates/feed-video.ts";

export async function refreshFeedVideos(library: Library, key: FeedKey, onPage: (loaded: number) => Promise<void>, shouldStop: () => boolean): Promise<void> {
    await library.ready();
    const record = savedFeed(library, key);
    const status = record?.status;
    if (!record || !status?.followed) return;
    const fetchPage = createFeedVideoLoader();
    const boundary = new Set(status.uploads.headIds ?? status.uploads.history?.seenIds ?? []);
    const seen = new Set<ItemKey>();
    let headIds: ItemKey[] = [];
    let total: number | undefined;
    let revision = status.uploads.revision;
    for (let page = 1; !shouldStop(); page++) {
        const result = await fetchPage(record, page, uploadPageSize);
        if (shouldStop()) return;
        if (total !== undefined && result.total !== total) throw new Error("The upload list changed during refresh. Retry refresh.");
        total = result.total;
        const keys = result.videos.map((video) => videoKey(video.bvid));
        if (keys.some((key) => seen.has(key))) throw new Error("The upload list repeated during refresh. Retry refresh.");
        for (const key of keys) seen.add(key);
        if (page === 1) headIds = keys;
        const done = boundary.size === 0 || keys.some((key) => boundary.has(key)) || !result.hasMore;
        const restartsCursor = !status.uploads.history && page === 1 && boundary.size === 0;
        const stored = await applyFeedVideos(library, key, revision, result, restartsCursor ? undefined : { headIds: done ? headIds : null });
        revision = stored.uploads.revision;
        await onPage(seen.size);
        if (done || shouldStop()) return;
        await pauseBetweenPages();
    }
}
