import type { AppItemRecord } from "../../models/item.ts";
import type { AppFeedRecord } from "../../models/feed.ts";
import type { DBSchema, IDBPDatabase } from "idb";
import type { AppAccountRecord } from "../../models/account.ts";
import type { FeedCategory } from "../../models/feed-category.ts";

export interface LibrarySchema extends DBSchema {
    metadata: { key: string; value: number };
    categories: { key: string; value: FeedCategory };
    accountRecords: { key: string; value: AppAccountRecord };
    itemRecords: { key: string; value: AppItemRecord };
    feedRecords: { key: string; value: AppFeedRecord };
}

export type LibraryDatabase = IDBPDatabase<LibrarySchema>;
export const databaseVersion = 12;
export const storeNames = ["metadata", "itemRecords", "feedRecords", "accountRecords", "categories"] as const;
