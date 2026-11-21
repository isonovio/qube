import { createFeedVideoLoader } from "../../../api/adapters/feed-videos/page.ts";
import { type FeedVideosAccess } from "../../../data/access/feed-videos.ts";
import { loadFeedVideos } from "./load.ts";

export async function loadAllFeedVideos(access: FeedVideosAccess, feedId: string, onPage: (loaded: number) => Promise<void>, shouldStop: () => boolean): Promise<void> {
    const fetchPage = createFeedVideoLoader();
    let latest = true;
    let loaded = 0;
    while (!shouldStop()) {
        loaded += await loadFeedVideos(access, feedId, latest, fetchPage);
        latest = false;
        await onPage(loaded);
        const status = (await access.loadFeed(feedId))?.status;
        if (!status?.uploads.history?.nextPage || shouldStop()) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
