import { itemKey } from "../../../../src/data/models/item.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { observeStorage, type StorageChanges } from "../../../../src/data/storage/changes.ts";
import { createStorage } from "../../../../src/data/storage/indexeddb/transaction.ts";
import { openLibrary } from "../../../../src/data/storage/indexeddb/create.ts";
import { loadSavedItems, saveVideoSnapshot } from "../../../../integrations/bilibili/data/item.ts";
import { setItemStates } from "../../../../src/data/updates/item.ts";
import { snapshot } from "../../../integrations/bilibili/fixtures.ts";

test("changes describe committed records and failed batches publish nothing", async (context) => {
    const name = `qube-changes-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const events: StorageChanges[] = [];
    const storage = observeStorage(createStorage(db), (changes) => events.push(changes));
    const saved = await saveVideoSnapshot(storage, snapshot());
    assert.equal(events.length, 1);
    assert.deepEqual([...events[0]!.itemIds], [itemKey(saved.identity)]);
    assert.equal(events[0]!.feeds, true);
    assert.equal(events[0]!.categories, false);
    assert.deepEqual((await db.get("itemRecords", itemKey(saved.identity)))?.identity, saved.identity);

    await assert.rejects(setItemStates(storage, [itemKey(saved.identity), "missing"], "watched"));
    assert.equal(events.length, 1);
    assert.equal((await db.get("itemRecords", itemKey(saved.identity)))?.status?.state, "unwatched");
    await setItemStates(storage, [itemKey(saved.identity), itemKey(saved.identity)], "watch_later");
    assert.equal(events.length, 2);
    assert.deepEqual([...events[1]!.itemIds], [itemKey(saved.identity)]);
    assert.equal(events[1]!.feeds, false);
});

test("targeted reload reads only requested IDs and returns persisted state", async (context) => {
    const name = `qube-targeted-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const saved = await saveVideoSnapshot(storage, snapshot());
    await setItemStates(storage, [itemKey(saved.identity)], "ignored");
    const reads: string[] = [];
    const records = await loadSavedItems(
        {
            ...storage,
            read: (operation) =>
                storage.read((access) =>
                    operation({
                        ...access,
                        async loadItemRecords() {
                            throw new Error("Full library read");
                        },
                        async loadItemRecord(id) {
                            reads.push(id);
                            return access.loadItemRecord(id);
                        },
                    }),
                ),
        },
        new Set([itemKey(saved.identity), "missing"]),
    );
    assert.deepEqual(reads, [itemKey(saved.identity), "missing"]);
    assert.equal(records.length, 1);
    assert.equal(records[0]!.status.state, "ignored");
});
