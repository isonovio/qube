import { itemRecord } from "../../fixtures.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB, openDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/create.ts";

test("a fresh version-eleven database creates current stores and reopens without data changes", async () => {
    const name = `qube-create-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    assert.equal(db.version, 11);
    assert.deepEqual([...db.objectStoreNames], ["accountRecords", "categories", "feedRecords", "itemFeeds", "itemRecords", "metadata"]);
    await db.put("itemRecords", itemRecord(), "item");
    assert.ok(db.transaction("itemRecords").store.indexNames.contains("publishedAt"));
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
    for (const version of [1, 2, 3, 4, 5]) {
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

test("version nine gains revision tracking without changing any stored records", async () => {
    const name = `qube-v9-${crypto.randomUUID()}`;
    const old = await openDB(name, 9, {
        upgrade(db) {
            db.createObjectStore("itemRecords");
            db.createObjectStore("feedRecords");
            db.createObjectStore("accountRecords");
            db.createObjectStore("categories", { keyPath: "id" });
            db.createObjectStore("itemFeeds", { keyPath: ["itemId", "feedId"] });
        },
    });
    const category = { id: "saved", name: "Saved category" };
    await old.put("categories", category);
    old.close();
    const db = await openLibrary(name);
    try {
        assert.equal(db.version, 11);
        assert.deepEqual(await db.getAll("categories"), [category]);
        assert.deepEqual(await db.getAll("metadata"), []);
    } finally {
        db.close();
        await deleteDB(name);
    }
});
