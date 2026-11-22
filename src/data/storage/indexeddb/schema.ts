import type { DBSchema, IDBPDatabase } from "idb";

import type { AppAccountRecord } from "#src/data/models/account.ts";
import type { AppFeedRecord } from "#src/data/models/feed.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";

export interface LibrarySchema extends DBSchema {
    metadata: { key: string; value: number };
    categories: { key: string; value: FeedCategory };
    accountRecords: { key: string; value: AppAccountRecord };
    itemRecords: { key: string; value: AppItemRecord };
    feedRecords: { key: string; value: AppFeedRecord };
}

export type LibraryDatabase = IDBPDatabase<LibrarySchema>;
export const databaseVersion = 13;
export const storeNames = ["metadata", "itemRecords", "feedRecords", "accountRecords", "categories"] as const;
