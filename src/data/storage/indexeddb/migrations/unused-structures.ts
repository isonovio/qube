import type { IDBPDatabase, IDBPTransaction } from "idb";

export function removeUnusedStructures(database: IDBPDatabase, transaction: IDBPTransaction<unknown, string[], "versionchange">): void {
    if (database.objectStoreNames.contains("itemFeeds")) database.deleteObjectStore("itemFeeds");
    const items = transaction.objectStore("itemRecords");
    if (items.indexNames.contains("publishedAt")) items.deleteIndex("publishedAt");
}
