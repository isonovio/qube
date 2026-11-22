import type { AppFeedRecord } from "#src/data/models/feed.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";

import type { FeedStatusView, FeedView, ItemView } from "./library.ts";

export interface LibraryProvider {
    id: string;
    projectItem(record: AppItemRecord): ItemView;
    feedLoadState(record: AppFeedRecord): FeedStatusView["itemsLoadState"];
}

export interface LibraryRegistry {
    projectItem(record: AppItemRecord): ItemView;
    projectFeed(record: AppFeedRecord): FeedView;
}
