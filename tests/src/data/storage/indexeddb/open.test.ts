import { itemRecord } from "../../fixtures.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB, openDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";

test("a fresh version-thirteen database creates current stores and reopens without data changes", async () => {
    const name = `qube-create-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    assert.equal(db.version, 13);
    assert.deepEqual([...db.objectStoreNames], ["accountRecords", "categories", "feedRecords", "itemRecords", "metadata"]);
    await db.put("itemRecords", itemRecord(), "item");
    assert.equal(db.transaction("itemRecords").store.indexNames.length, 0);
    db.close();
    const reopened = await openLibrary(name);
    try {
        assert.deepEqual(await reopened.get("itemRecords", "item"), itemRecord());
    } finally {
        reopened.close();
        await deleteDB(name);
    }
});

test("legacy databases are rejected without modifying their version or data", async () => {
    for (const version of Array.from({ length: 12 }, (_, index) => index + 1)) {
        const name = `qube-legacy-${crypto.randomUUID()}`;
        const old = await openDB(name, version, {
            upgrade(db) {
                db.createObjectStore("legacy");
            },
        });
        await old.put("legacy", { retained: true }, "record");
        old.close();
        await assert.rejects(openLibrary(name), new RegExp(`version ${version} requires.*migration-capable`));
        const unchanged = await openDB(name);
        try {
            assert.equal(unchanged.version, version);
            assert.deepEqual([...unchanged.objectStoreNames], ["legacy"]);
            assert.deepEqual(await unchanged.get("legacy", "record"), {
                retained: true,
            });
        } finally {
            unchanged.close();
            await deleteDB(name);
        }
    }
});
