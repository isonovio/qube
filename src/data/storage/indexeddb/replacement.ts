import type { IDBPTransaction } from "idb";

import { changesByCollection, type CommittedUpdate, type RecordChanges } from "#src/data/library/changes.ts";
import { type CollectionName, eachCollection, type RecordsByCollection } from "#src/data/library/collection-kinds.ts";

import { createWriteAccess } from "./access.ts";
import type { LibrarySchema, storeNames } from "./schema.ts";

function changes<T>(previous: string[], upserts: T[], key: (record: T) => string): RecordChanges<T> {
    const retained = new Set(upserts.map(key));
    return { upserts, deleted: previous.filter((id) => !retained.has(id)) };
}

type Transaction = IDBPTransaction<LibrarySchema, typeof storeNames, "readwrite">;

// Empties every collection and returns the keys each one held.
async function clearCollections(tx: Transaction): Promise<Record<CollectionName, string[]>> {
    const cleared = eachCollection(async (name, kind) => {
        const store = tx.objectStore(kind.store);
        const keys = await store.getAllKeys();
        await store.clear();
        return [name, keys] as const;
    });
    return Object.fromEntries(await Promise.all(cleared)) as Record<CollectionName, string[]>;
}

async function saveRecords(tx: Transaction, records: RecordsByCollection): Promise<void> {
    const access = createWriteAccess(tx);
    await Promise.all([
        ...records.items.map(access.saveItemRecord),
        ...records.feeds.map(access.saveFeed),
        ...records.accounts.map(access.saveAccountRecord),
        ...records.categories.map(access.saveCategory),
    ]);
}

// A replacement advances the generation as well, so that dashboards holding the old library reload.
async function advanceRevision(tx: Transaction): Promise<number> {
    const metadata = tx.objectStore("metadata");
    const revision = ((await metadata.get("revision")) ?? 0) + 1;
    const generation = ((await metadata.get("generation")) ?? 0) + 1;
    await metadata.put(revision, "revision");
    await metadata.put(generation, "generation");
    return revision;
}

export async function replaceRecords(tx: Transaction, records: RecordsByCollection): Promise<CommittedUpdate> {
    const previousKeys = await clearCollections(tx);
    await saveRecords(tx, records);
    const revision = await advanceRevision(tx);
    return { revision, replacement: true, ...changesByCollection((name, kind) => changes(previousKeys[name], records[name], kind.key)) };
}
