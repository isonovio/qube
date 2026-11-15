import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/create.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/transaction.ts";

test("a failed composition rolls back replaced relationships and newly written records", async (context) => {
    const name = `qube-transaction-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    await storage.write((access) =>
        access.replaceItemFeeds("item", ["original"]),
    );
    await assert.rejects(
        storage.write(async (access) => {
            await access.replaceItemFeeds("item", ["replacement"]);
            await access.saveItemRecord({
                item: { id: "item" },
                status: { itemId: "item", state: "unwatched" },
            });
            throw new Error("Composition failed");
        }),
        /Composition failed/,
    );
    assert.deepEqual(await db.getAll("itemFeeds"), [
        { itemId: "item", feedId: "original" },
    ]);
    assert.deepEqual(
        await storage.read((access) => access.loadItemRecords()),
        [],
    );
});
