import type { LibraryCollections } from "./collections.ts";
import type { CommittedUpdate } from "./changes.ts";
import type { AppItemRecord } from "../models/item.ts";
import type { AppFeedRecord } from "../models/feed.ts";
import type { AccountIdentity, AppAccountRecord } from "../models/account.ts";
import type { FeedCategory } from "../models/feed-category.ts";

export interface ReadAccess {
    loadCategories(): Promise<FeedCategory[]>;
    loadCategory(id: string): Promise<FeedCategory | null>;
    loadAccountRecords(): Promise<AppAccountRecord[]>;
    loadAccountRecord(identity: AccountIdentity): Promise<AppAccountRecord | null>;
    loadItemRecord(itemId: string): Promise<AppItemRecord | null>;
    loadItemRecords(): Promise<AppItemRecord[]>;
    loadFeeds(): Promise<AppFeedRecord[]>;
    loadFeed(feedId: string): Promise<AppFeedRecord | null>;
}

export interface WriteAccess extends ReadAccess {
    saveCategory(category: FeedCategory): Promise<void>;
    removeCategory(id: string): Promise<void>;
    saveAccountRecord(record: AppAccountRecord): Promise<void>;
    saveItemRecord<R extends AppItemRecord>(record: R): Promise<void>;
    saveFeed<R extends AppFeedRecord>(record: R): Promise<void>;
}

// Accesses live only within the callback; fetch external data before starting it.
export interface Storage {
    snapshot(): Promise<LibraryCollections>;
    // Replacement invalidates writes from all existing storage sessions, including this one.
    replace(records: Omit<LibraryCollections, "revision">): Promise<void>;
    revision(): Promise<number>;
    subscribe(listener: (update: CommittedUpdate) => void): () => void;
    read<T>(operation: (access: ReadAccess) => Promise<T>): Promise<T>;
    write<T>(operation: (access: WriteAccess) => Promise<T>): Promise<T>;
}
