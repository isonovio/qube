import type { AppItemRecord, ItemStatus } from "../models/item.ts";
import type { Feed, FeedUserState } from "../models/feed.ts";
import type { AccountIdentity, AccountRecord } from "../models/account.ts";
import type { FeedCategory } from "../models/category.ts";

export type ItemRecord = AppItemRecord<unknown, Pick<ItemStatus, "state">>;
export type FeedRecord = { id: string; data: Feed; fetchedAt: number };

export interface ReadAccess {
    loadCategories(): Promise<FeedCategory[]>;
    loadCategory(id: string): Promise<FeedCategory | null>;
    loadAccountRecords(): Promise<AccountRecord[]>;
    loadAccountRecord(identity: AccountIdentity): Promise<AccountRecord | null>;
    loadItemRecord(itemId: string): Promise<ItemRecord | null>;
    loadItemRecords(): Promise<ItemRecord[]>;
    loadFeeds(): Promise<FeedRecord[]>;
    loadFeed(feedId: string): Promise<FeedRecord | null>;
    loadFeedPreferences(feedId: string): Promise<FeedUserState | null>;
}

export interface WriteAccess extends ReadAccess {
    saveCategory(category: FeedCategory): Promise<void>;
    removeCategory(id: string): Promise<void>;
    saveAccountRecord(record: AccountRecord): Promise<void>;
    saveItemRecord(record: ItemRecord): Promise<void>;
    saveFeed(record: FeedRecord): Promise<void>;
    saveFeedPreferences(state: FeedUserState): Promise<void>;
    replaceItemFeeds(itemId: string, feedIds: string[]): Promise<void>;
}

// Accesses live only within the callback; fetch external data before starting it.
export interface Storage {
    read<T>(operation: (access: ReadAccess) => Promise<T>): Promise<T>;
    write<T>(operation: (access: WriteAccess) => Promise<T>): Promise<T>;
}
