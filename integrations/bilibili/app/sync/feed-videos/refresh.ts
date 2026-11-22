import type { Library } from "#src/data/library/library.ts";
import { createFeedVideoLoader } from "#integrations/bilibili/api/adapters/feed-videos/page.ts";
import { videoKey } from "#integrations/bilibili/data/models/video.ts";
import { savedFeed } from "#integrations/bilibili/data/queries/feed.ts";
import { applyFeedVideos } from "#integrations/bilibili/data/updates/feed-video.ts";

export async function refreshFeedVideos(library: Library, feedId: string, onPage: (loaded: number) => Promise<void>, shouldStop: () => boolean): Promise<void> {
    await library.ready();
    const record = savedFeed(library, feedId);
    const status = record?.status;
    if (!record || !status?.followed) return;
    const fetchPage = createFeedVideoLoader();
    const boundary = new Set(status.uploads.headIds ?? status.uploads.history?.seenIds ?? []);
    const seen = new Set<string>();
    let headIds: string[] = [];
    let total: number | undefined;
    let revision = status.uploads.revision;
    for (let page = 1; !shouldStop(); page++) {
        const result = await fetchPage(record, page);
        if (shouldStop()) return;
        if (total !== undefined && result.total !== total) throw new Error("The upload list changed during refresh. Retry refresh.");
        total = result.total;
        const ids = result.videos.map((video) => videoKey(video.bvid));
        if (ids.some((id) => seen.has(id))) throw new Error("The upload list repeated during refresh. Retry refresh.");
        for (const id of ids) seen.add(id);
        if (page === 1) headIds = ids;
        const done = boundary.size === 0 || ids.some((id) => boundary.has(id)) || !result.hasMore;
        await applyFeedVideos(library, feedId, revision++, result, !status.uploads.history && page === 1 && boundary.size === 0 ? undefined : { headIds: done ? headIds : null });
        await onPage(seen.size);
        if (done || shouldStop()) return;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
