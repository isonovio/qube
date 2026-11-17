import type { AppItemRecord } from "../../data/models/item.ts";
import type { AppFeedRecord } from "../../data/models/feed.ts";
import type { ItemView, FeedView } from "./library.ts";

export interface LibraryProvider {
    id: string;
    projectItem(record: AppItemRecord): ItemView;
    projectFeed(record: AppFeedRecord): FeedView;
}

export interface LibraryRegistry {
    projectItem(record: AppItemRecord): ItemView;
    projectFeed(record: AppFeedRecord): FeedView;
}
