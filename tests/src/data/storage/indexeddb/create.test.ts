import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB, openDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/create.ts";

test("a fresh version-six database creates current stores and reopens without data changes", async () => {
    const name = `qube-create-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    assert.equal(db.version, 6);
    assert.deepEqual(
        [...db.objectStoreNames],
        [
            "accountStatuses",
            "accounts",
            "categories",
            "feedUserStates",
            "feeds",
            "itemFeeds",
            "itemStatuses",
            "items",
        ],
    );
    await db.put("items", { id: "item" });
    assert.ok(db.transaction("items").store.indexNames.contains("publishedAt"));
    db.close();
    const reopened = await openLibrary(name);
    try {
        assert.deepEqual(await reopened.get("items", "item"), { id: "item" });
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
        await assert.rejects(
            openLibrary(name),
            new RegExp(`version ${version} requires.*migration-capable`),
        );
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
