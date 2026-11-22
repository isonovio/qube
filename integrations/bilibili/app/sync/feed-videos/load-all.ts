import type { Library } from "#src/data/library/library.ts";
import type { FeedKey } from "#src/data/models/feed.ts";
import { createFeedVideoLoader } from "#integrations/bilibili/api/adapters/feed-videos/page.ts";
import { pauseBetweenPages } from "#integrations/bilibili/app/sync/pause.ts";
import { savedFeed } from "#integrations/bilibili/data/queries/feed.ts";

import { loadFeedVideos } from "./load.ts";

export async function loadAllFeedVideos(library: Library, key: FeedKey, onPage: (loaded: number) => Promise<void>, shouldStop: () => boolean): Promise<void> {
    await library.ready();
    const fetchPage = createFeedVideoLoader();
    let latest = true;
    let loaded = 0;
    while (!shouldStop()) {
        loaded += await loadFeedVideos(library, key, latest, fetchPage);
        latest = false;
        await onPage(loaded);
        const status = savedFeed(library, key)?.status;
        if (!status?.uploads.history?.nextPage || shouldStop()) break;
        await pauseBetweenPages();
    }
}
