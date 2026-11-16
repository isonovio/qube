import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { openDB, deleteDB } from "idb";
import { openLibrary } from "../../../../../../src/data/storage/indexeddb/open.ts";
import { removeUnusedStructures } from "../../../../../../src/data/storage/indexeddb/migrations/unused-structures.ts";

async function previousDatabase(name: string) {
    const db = await openDB(name, 11, {
        upgrade(db) {
            for (const store of ["metadata", "categories", "feedRecords", "accountRecords"]) db.createObjectStore(store);
            db.createObjectStore("itemRecords").createIndex("publishedAt", "metadata.publishedAt");
            db.createObjectStore("itemFeeds", { keyPath: ["itemId", "feedId"] });
        },
    });
    const records = {
        item: { identity: { integration: "example", id: "item" }, metadata: { publishedAt: 100, creators: ["feed"] }, status: { state: "watched", custom: { position: 20 } } },
        feed: {
            identity: { integration: "example", id: "feed" },
            metadata: { name: "Feed" },
            status: { metadataFetchedAt: 200, followed: true, priority: 2, categoryId: "category", cursor: 5 },
        },
        account: { identity: { integration: "example", id: "account" }, metadata: { name: "Account" }, status: { cursor: 42 } },
        category: { id: "category", name: "Category" },
    };
    await db.put("itemRecords", records.item, "item");
    await db.put("feedRecords", records.feed, "feed");
    await db.put("accountRecords", records.account, "account");
    await db.put("categories", records.category, "category");
    await db.put("metadata", 7, "revision");
    await db.put("itemFeeds", { itemId: "item", feedId: "feed" });
    db.close();
    return records;
}

test("version eleven removes unused structures without changing records or revision", async () => {
    const name = `unused-structures-${crypto.randomUUID()}`;
    const records = await previousDatabase(name);
    const db = await openLibrary(name);
    try {
        assert.equal(db.version, 12);
        assert.equal(Array.from<string>(db.objectStoreNames).includes("itemFeeds"), false);
        assert.equal(db.transaction("itemRecords").store.indexNames.length, 0);
        assert.deepEqual(await db.get("itemRecords", "item"), records.item);
        assert.deepEqual(await db.get("feedRecords", "feed"), records.feed);
        assert.deepEqual(await db.get("accountRecords", "account"), records.account);
        assert.deepEqual(await db.get("categories", "category"), records.category);
        assert.equal(await db.get("metadata", "revision"), 7);
    } finally {
        db.close();
        await deleteDB(name);
    }
});

test("aborting the cleanup upgrade restores the removed store and index", async () => {
    const name = `unused-structures-rollback-${crypto.randomUUID()}`;
    const records = await previousDatabase(name);
    await assert.rejects(
        openDB(name, 12, {
            upgrade(db, _old, _new, tx) {
                void tx.done.catch(() => {});
                removeUnusedStructures(db, tx);
                tx.abort();
            },
        }),
    );
    const db = await openDB(name);
    try {
        assert.equal(db.version, 11);
        assert.deepEqual(await db.getAll("itemFeeds"), [{ itemId: "item", feedId: "feed" }]);
        assert.deepEqual(await db.getFromIndex("itemRecords", "publishedAt", 100), records.item);
    } finally {
        db.close();
        await deleteDB(name);
    }
});
