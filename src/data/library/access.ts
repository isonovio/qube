import type { AccountKey, AppAccountRecord } from "#src/data/models/account.ts";
import type { AppFeedRecord, FeedKey } from "#src/data/models/feed.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";
import type { AppItemRecord, ItemKey } from "#src/data/models/item.ts";

import type { CommittedUpdate } from "./changes.ts";
import type { RecordsByCollection } from "./collection-kinds.ts";
import type { LibraryCollections } from "./collections.ts";

export interface ReadAccess {
    loadCategories(): Promise<FeedCategory[]>;
    loadCategory(id: string): Promise<FeedCategory | null>;
    loadAccountRecords(): Promise<AppAccountRecord[]>;
    loadAccountRecord(key: AccountKey): Promise<AppAccountRecord | null>;
    loadItemRecord(key: ItemKey): Promise<AppItemRecord | null>;
    loadItemRecords(): Promise<AppItemRecord[]>;
    loadFeeds(): Promise<AppFeedRecord[]>;
    loadFeed(key: FeedKey): Promise<AppFeedRecord | null>;
}

export interface WriteAccess extends ReadAccess {
    saveCategory(category: FeedCategory): Promise<void>;
    removeCategory(id: string): Promise<void>;
    saveAccountRecord(record: AppAccountRecord): Promise<void>;
    saveItemRecord<R extends AppItemRecord>(record: R): Promise<void>;
    saveFeed<R extends AppFeedRecord>(record: R): Promise<void>;
}

export interface SnapshotReader {
    snapshot(): Promise<LibraryCollections>;
}

export interface LibraryReplacer {
    // Replacement invalidates writes from all existing storage sessions, including this one.
    replace(records: RecordsByCollection): Promise<void>;
}

// Accesses live only within the callback; fetch external data before starting it.
export interface Storage extends SnapshotReader, LibraryReplacer {
    revision(): Promise<number>;
    subscribe(listener: (update: CommittedUpdate) => void): () => void;
    write<T>(operation: (access: WriteAccess) => Promise<T>): Promise<T>;
}
