import type { IDBPTransaction } from "idb";

import type { CommittedUpdate, RecordChanges } from "#src/data/library/changes.ts";
import type { LibraryCollections } from "#src/data/library/collections.ts";
import { accountKey } from "#src/data/models/account.ts";
import { feedKey } from "#src/data/models/feed.ts";
import { itemKey } from "#src/data/models/item.ts";

import { createWriteAccess } from "./access.ts";
import type { LibrarySchema, storeNames } from "./schema.ts";

function changes<T>(previous: string[], upserts: T[], key: (record: T) => string): RecordChanges<T> {
    const retained = new Set(upserts.map(key));
    return { upserts, deleted: previous.filter((id) => !retained.has(id)) };
}

export async function replaceRecords(tx: IDBPTransaction<LibrarySchema, typeof storeNames, "readwrite">, records: Omit<LibraryCollections, "revision">): Promise<CommittedUpdate> {
    const [items, feeds, accounts, categories] = await Promise.all([
        tx.objectStore("itemRecords").getAllKeys(),
        tx.objectStore("feedRecords").getAllKeys(),
        tx.objectStore("accountRecords").getAllKeys(),
        tx.objectStore("categories").getAllKeys(),
    ]);
    await Promise.all((["itemRecords", "feedRecords", "accountRecords", "categories"] as const).map((name) => tx.objectStore(name).clear()));
    const access = createWriteAccess(tx);
    await Promise.all([
        ...records.items.map(access.saveItemRecord),
        ...records.feeds.map(access.saveFeed),
        ...records.accounts.map(access.saveAccountRecord),
        ...records.categories.map(access.saveCategory),
    ]);
    const metadata = tx.objectStore("metadata");
    const revision = ((await metadata.get("revision")) ?? 0) + 1;
    const generation = ((await metadata.get("generation")) ?? 0) + 1;
    await metadata.put(revision, "revision");
    await metadata.put(generation, "generation");
    return {
        revision,
        replacement: true,
        items: changes(items, records.items, (record) => itemKey(record.identity)),
        feeds: changes(feeds, records.feeds, (record) => feedKey(record.identity)),
        accounts: changes(accounts, records.accounts, (record) => accountKey(record.identity)),
        categories: changes(categories, records.categories, (record) => record.id),
    };
}
