import { removeUnusedStructures } from "./unused-structures.ts";
import type { IDBPDatabase, IDBPTransaction } from "idb";
import { databaseVersion, type LibraryDatabase, type LibrarySchema, type storeNames } from "../schema.ts";
import { migrateItems } from "./items.ts";
import { migrateFeeds } from "./feeds.ts";
import { migrateAccounts } from "./accounts.ts";
import { migrateFeedStatus } from "./feed-status.ts";

export function supportsVersion(version: number): boolean {
    return version >= 6 && version < databaseVersion;
}

export async function upgradeLibrary(
    database: LibraryDatabase,
    transaction: IDBPTransaction<LibrarySchema, Array<(typeof storeNames)[number]>, "versionchange">,
    oldVersion: number,
): Promise<void> {
    const db = database as unknown as IDBPDatabase;
    const tx = transaction as unknown as IDBPTransaction<unknown, string[], "versionchange">;
    if (oldVersion < 10) database.createObjectStore("metadata");
    if (oldVersion === 6) db.createObjectStore("itemRecords").createIndex("publishedAt", "metadata.publishedAt");
    if (oldVersion < 8) database.createObjectStore("feedRecords");
    if (oldVersion < 9) database.createObjectStore("accountRecords");
    if (oldVersion === 6) await migrateItems(db, tx);
    if (oldVersion < 8) await migrateFeeds(db, tx);
    if (oldVersion < 9) await migrateAccounts(db, tx);
    if (oldVersion < 11) await migrateFeedStatus(tx);
    removeUnusedStructures(db, tx);
}
