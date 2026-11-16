import type { LibraryCollections } from "../library/collections.ts";
import type { CommittedUpdate } from "./changes.ts";
import type { AppItemRecord, ItemStatus } from "../models/item.ts";
import type { AppFeedRecord, FeedMetadata } from "../models/feed.ts";
import type { AccountIdentity, AppAccountRecord } from "../models/account.ts";
import type { FeedCategory } from "../models/feed-category.ts";

export type ItemRecord = AppItemRecord<unknown, Pick<ItemStatus, "state">>;
export type FeedRecord = AppFeedRecord<FeedMetadata & { fetchedAt: number }>;

export interface ReadAccess {
    loadCategories(): Promise<FeedCategory[]>;
    loadCategory(id: string): Promise<FeedCategory | null>;
    loadAccountRecords(): Promise<AppAccountRecord[]>;
    loadAccountRecord(identity: AccountIdentity): Promise<AppAccountRecord | null>;
    loadItemRecord(itemId: string): Promise<ItemRecord | null>;
    loadItemRecords(): Promise<ItemRecord[]>;
    loadFeeds(): Promise<FeedRecord[]>;
    loadFeed(feedId: string): Promise<FeedRecord | null>;
}

export interface WriteAccess extends ReadAccess {
    saveCategory(category: FeedCategory): Promise<void>;
    removeCategory(id: string): Promise<void>;
    saveAccountRecord(record: AppAccountRecord): Promise<void>;
    saveItemRecord(record: ItemRecord): Promise<void>;
    saveFeed(record: FeedRecord): Promise<void>;
    replaceItemFeeds(itemId: string, feedIds: string[]): Promise<void>;
}

// Accesses live only within the callback; fetch external data before starting it.
export interface Storage {
    snapshot(): Promise<LibraryCollections>;
    revision(): Promise<number>;
    subscribe(listener: (update: CommittedUpdate) => void): () => void;
    read<T>(operation: (access: ReadAccess) => Promise<T>): Promise<T>;
    write<T>(operation: (access: WriteAccess) => Promise<T>): Promise<T>;
}
