import type { DBSchema, IDBPDatabase } from "idb";
import type { Item, ItemFeed, ItemStatus } from "../../models/item.ts";
import type { Feed, FeedUserState } from "../../models/feed.ts";
import type { AccountRecord } from "../../models/account.ts";
import type { FeedCategory } from "../../models/category.ts";

export interface LibrarySchema extends DBSchema {
    categories: { key: string; value: FeedCategory };
    accounts: { key: [string, string]; value: AccountRecord["account"] };
    accountStatuses: { key: [string, string]; value: AccountRecord["status"] };
    items: { key: string; value: Item; indexes: { publishedAt: number } };
    feeds: {
        key: string;
        value: { id: string; data: Feed; fetchedAt: number };
    };
    itemFeeds: {
        key: [string, string];
        value: ItemFeed;
        indexes: { itemId: string; feedId: string };
    };
    itemStatuses: { key: string; value: ItemStatus };
    feedUserStates: { key: string; value: FeedUserState };
}

export type LibraryDatabase = IDBPDatabase<LibrarySchema>;
export const storeNames = [
    "items",
    "itemStatuses",
    "feeds",
    "feedUserStates",
    "itemFeeds",
    "accounts",
    "accountStatuses",
    "categories",
] as const;
