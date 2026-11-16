import type { ItemRecord, FeedRecord } from "../access.ts";
import type { DBSchema, IDBPDatabase } from "idb";
import type { ItemFeed } from "../../models/item.ts";
import type { AppAccountRecord } from "../../models/account.ts";
import type { FeedCategory } from "../../models/feed-category.ts";

export interface LibrarySchema extends DBSchema {
    metadata: { key: string; value: number };
    categories: { key: string; value: FeedCategory };
    accountRecords: { key: string; value: AppAccountRecord };
    itemRecords: { key: string; value: ItemRecord; indexes: { publishedAt: number } };
    feedRecords: { key: string; value: FeedRecord };
    itemFeeds: {
        key: [string, string];
        value: ItemFeed;
        indexes: { itemId: string; feedId: string };
    };
}

export type LibraryDatabase = IDBPDatabase<LibrarySchema>;
export const storeNames = ["metadata", "itemRecords", "feedRecords", "itemFeeds", "accountRecords", "categories"] as const;
