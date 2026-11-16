import type { ItemRecord, FeedRecord } from "../../data/storage/access.ts";
import type { ItemView, FeedView } from "./library.ts";

export interface LibraryProvider {
    id: string;
    item(record: ItemRecord): ItemView;
    projectFeed(record: FeedRecord): FeedView;
}

export interface LibraryRegistry {
    item(record: ItemRecord): ItemView;
    projectFeed(record: FeedRecord): FeedView;
}
