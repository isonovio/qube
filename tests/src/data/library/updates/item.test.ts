import { testWriter } from "../fixtures.ts";
import { testLibrary } from "../fixtures.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { itemRecord } from "../../fixtures.ts";
import { itemKey } from "../../../../../src/data/models/item.ts";
import { itemById } from "../../../../../src/data/library/queries/items.ts";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";
import { setItemState } from "../../../../../src/data/library/updates/item.ts";

test("the same local ID in two integrations remains independent; a mismatched reconciliation cannot replace another identity", async () => {
    const name = `identity-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    const storage = createStorage(db);
    const first = itemRecord("same-id", "first");
    const second = itemRecord("same-id", "second");
    try {
        await storage.write(async (access) => {
            await access.saveItemRecord(first);
            await access.saveItemRecord(second);
        });
        await setItemState(testWriter(storage), itemKey(first.identity), "watched");
        assert.equal(itemById(await storage.snapshot(), itemKey(first.identity))?.status.state, "watched");
        assert.deepEqual(itemById(await storage.snapshot(), itemKey(second.identity)), second);
        await assert.rejects(
            (await testLibrary(storage)).update((records) => records.item(itemKey(first.identity), () => second)),
            /identity/i,
        );
        assert.equal(await db.count("itemRecords"), 2);
        assert.equal("itemId" in first.status, false);
        assert.equal("id" in first.metadata, false);
    } finally {
        db.close();
        await deleteDB(name);
    }
});
