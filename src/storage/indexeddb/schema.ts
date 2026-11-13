import type { DBSchema, IDBPDatabase } from "idb";
import type { Item, ItemFeed, ItemStatus } from "../../models/item.ts";
import type { Feed, FeedUserState } from "../../models/feed.ts";
import type { KnownAccount } from "../../models/account.ts";

export interface LibrarySchema extends DBSchema {
    knownAccounts: { key: [string, string]; value: KnownAccount };
    items: { key: string; value: Item; indexes: { publishedAt: number } };
    feeds: { key: string; value: { id: string; data: Feed; fetchedAt: number } };
    itemFeeds: { key: [string, string]; value: ItemFeed; indexes: { itemId: string; feedId: string } };
    itemStatuses: { key: string; value: ItemStatus };
    feedUserStates: { key: string; value: FeedUserState };
}

export type LibraryDatabase = IDBPDatabase<LibrarySchema>;
export const storeNames = ["items", "itemStatuses", "feeds", "feedUserStates", "itemFeeds", "knownAccounts"] as const;

