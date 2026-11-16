import type { ItemRecord } from "../access.ts";
import type { DBSchema, IDBPDatabase } from "idb";
import type { ItemFeed } from "../../models/item.ts";
import type { Feed, FeedUserState } from "../../models/feed.ts";
import type { AccountRecord } from "../../models/account.ts";
import type { FeedCategory } from "../../models/category.ts";

export interface LibrarySchema extends DBSchema {
    categories: { key: string; value: FeedCategory };
    accounts: { key: [string, string]; value: AccountRecord["account"] };
    accountStatuses: { key: [string, string]; value: AccountRecord["status"] };
    itemRecords: { key: string; value: ItemRecord; indexes: { publishedAt: number } };
    feeds: {
        key: string;
        value: { id: string; data: Feed; fetchedAt: number };
    };
    itemFeeds: {
        key: [string, string];
        value: ItemFeed;
        indexes: { itemId: string; feedId: string };
    };
    feedUserStates: { key: string; value: FeedUserState };
}

export type LibraryDatabase = IDBPDatabase<LibrarySchema>;
export const storeNames = ["itemRecords", "feeds", "feedUserStates", "itemFeeds", "accounts", "accountStatuses", "categories"] as const;
