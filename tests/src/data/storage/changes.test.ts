import { testWriter } from "../library/fixtures.ts";
import { testLibrary } from "../library/fixtures.ts";
import "fake-indexeddb/auto";
import { deleteDB } from "idb";
import assert from "node:assert/strict";
import { test } from "node:test";
import { saveVideoSnapshot } from "../../../../integrations/bilibili/data/updates/item.ts";
import { type CommittedUpdate } from "../../../../src/data/library/changes.ts";
import { setItemStates } from "../../../../src/data/library/updates/item.ts";
import { itemKey } from "../../../../src/data/models/item.ts";
import { openLibrary } from "../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../src/data/storage/indexeddb/storage.ts";
import { snapshot } from "../../../integrations/bilibili/fixtures.ts";
test("changes describe committed records and failed batches publish nothing", async (context) => {
    const name = `qube-changes-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const events: CommittedUpdate[] = [];
    const storage = createStorage(db);
    storage.subscribe((update) => events.push(update));
    const saved = await saveVideoSnapshot(await testLibrary(storage), snapshot());
    assert.equal(events.length, 1);
    assert.deepEqual(
        events[0]!.items.upserts.map((record) => itemKey(record.identity)),
        [itemKey(saved.identity)],
    );
    assert.equal(events[0]!.feeds.upserts.length, 1);
    assert.deepEqual(events[0]!.categories, { upserts: [], deleted: [] });
    assert.equal(events[0]!.revision, 1);
    assert.deepEqual((await db.get("itemRecords", itemKey(saved.identity)))?.identity, saved.identity);
    await assert.rejects(setItemStates(testWriter(storage), [itemKey(saved.identity), "missing"], "watched"));
    assert.equal(events.length, 1);
    assert.equal((await db.get("itemRecords", itemKey(saved.identity)))?.status?.state, "unwatched");
    await setItemStates(testWriter(storage), [itemKey(saved.identity), itemKey(saved.identity)], "watch_later");
    assert.equal(events.length, 2);
    assert.deepEqual(
        events[1]!.items.upserts.map((record) => itemKey(record.identity)),
        [itemKey(saved.identity)],
    );
    assert.deepEqual(events[1]!.feeds, { upserts: [], deleted: [] });
    assert.equal(events[1]!.revision, 2);
    assert.equal(events[1]!.items.upserts[0]!.status.state, "watch_later");
    assert.equal(await storage.revision(), 2);
});
