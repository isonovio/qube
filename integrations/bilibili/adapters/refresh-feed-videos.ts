import type { FeedVideosAccess } from "./feed-videos.ts";
import { createFeedVideoLoader } from "./feed-video-page.ts";

export async function refreshFeedVideos(
    access: FeedVideosAccess,
    feedId: string,
    onPage: (loaded: number) => Promise<void>,
    shouldStop: () => boolean,
): Promise<void> {
    const record = await access.loadFeed(feedId);
    const status = record?.status;
    if (!record || !status?.followed) return;
    const fetchPage = createFeedVideoLoader();
    const boundary = new Set(
        status.videoHeadIds ?? status.videoCursor?.seenIds ?? [],
    );
    const seen = new Set<string>();
    let headIds: string[] = [];
    let total: number | undefined;
    let revision = status.videosRevision ?? 0;
    for (let page = 1; !shouldStop(); page++) {
        const result = await fetchPage(record.feed, page);
        if (shouldStop()) return;
        if (total !== undefined && result.total !== total)
            throw new Error(
                "The upload list changed during refresh. Retry refresh.",
            );
        total = result.total;
        const ids = result.videos.map((video) => video.id);
        if (ids.some((id) => seen.has(id)))
            throw new Error(
                "The upload list repeated during refresh. Retry refresh.",
            );
        for (const id of ids) seen.add(id);
        if (page === 1) headIds = ids;
        const done =
            boundary.size === 0 ||
            ids.some((id) => boundary.has(id)) ||
            !result.hasMore;
        await access.applyPage(
            feedId,
            revision++,
            result,
            !status.videoCursor && page === 1 && boundary.size === 0
                ? undefined
                : { headIds: done ? headIds : null },
        );
        await onPage(seen.size);
        if (done || shouldStop()) return;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
