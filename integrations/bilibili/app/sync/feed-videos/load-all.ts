import type { Library } from "#src/data/library/library.ts";
import { createFeedVideoLoader } from "#integrations/bilibili/api/adapters/feed-videos/page.ts";
import { savedFeed } from "#integrations/bilibili/data/queries/feed.ts";

import { loadFeedVideos } from "./load.ts";

export async function loadAllFeedVideos(library: Library, feedId: string, onPage: (loaded: number) => Promise<void>, shouldStop: () => boolean): Promise<void> {
    await library.ready();
    const fetchPage = createFeedVideoLoader();
    let latest = true;
    let loaded = 0;
    while (!shouldStop()) {
        loaded += await loadFeedVideos(library, feedId, latest, fetchPage);
        latest = false;
        await onPage(loaded);
        const status = savedFeed(library, feedId)?.status;
        if (!status?.uploads.history?.nextPage || shouldStop()) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
