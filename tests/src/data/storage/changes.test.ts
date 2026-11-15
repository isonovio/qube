import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import {
    observeStorage,
    type StorageChanges,
} from "../../../../src/data/storage/changes.ts";
import { createStorage } from "../../../../src/data/storage/indexeddb/transaction.ts";
import { openLibrary } from "../../../../src/data/storage/indexeddb/create.ts";
import {
    loadSavedItems,
    saveVideoSnapshot,
} from "../../../../integrations/bilibili/data/item.ts";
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
    const storage = observeStorage(createStorage(db), (changes) =>
        events.push(changes),
    );
    const saved = await saveVideoSnapshot(storage, snapshot());
    assert.equal(events.length, 1);
    assert.deepEqual([...events[0]!.itemIds], [saved.item.id]);
    assert.equal(events[0]!.feeds, true);
    assert.equal(events[0]!.categories, false);
    assert.equal((await db.get("items", saved.item.id))?.id, saved.item.id);

    await assert.rejects(
        setItemStates(storage, [saved.item.id, "missing"], "watched"),
    );
    assert.equal(events.length, 1);
    assert.equal(
        (await db.get("itemStatuses", saved.item.id))?.state,
        "unwatched",
    );
    await setItemStates(storage, [saved.item.id, saved.item.id], "watch_later");
    assert.equal(events.length, 2);
    assert.deepEqual([...events[1]!.itemIds], [saved.item.id]);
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
    await setItemStates(storage, [saved.item.id], "ignored");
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
        new Set([saved.item.id, "missing"]),
    );
    assert.deepEqual(reads, [saved.item.id, "missing"]);
    assert.equal(records.length, 1);
    assert.equal(records[0]!.status.state, "ignored");
});
