import type { AppItemRecord } from "../../data/models/item.ts";
import type { AppFeedRecord } from "../../data/models/feed.ts";
import type { ItemView, FeedView, FeedStatusView } from "./library.ts";

export interface LibraryProvider {
    id: string;
    projectItem(record: AppItemRecord): ItemView;
    feedLoadState(record: AppFeedRecord): FeedStatusView["itemsLoadState"];
}

export interface LibraryRegistry {
    projectItem(record: AppItemRecord): ItemView;
    projectFeed(record: AppFeedRecord): FeedView;
}
