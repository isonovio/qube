import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB, openDB } from "idb";
import { openLibrary } from "../../../../src/storage/indexeddb/create.ts";

test("version two adds known accounts while preserving all version-one records and indexes", async (context) => {
    const name = `qube-migration-${crypto.randomUUID()}`;
    context.after(async () => { await deleteDB(name); });
    const old = await openDB(name, 1, { upgrade(db) {
        db.createObjectStore("items", { keyPath: "id" }).createIndex("publishedAt", "metadata.publishedAt");
        db.createObjectStore("feeds", { keyPath: "id" });
        db.createObjectStore("itemStatuses", { keyPath: "itemId" });
        db.createObjectStore("feedUserStates", { keyPath: "feedId" });
        const links = db.createObjectStore("itemFeeds", { keyPath: ["itemId", "feedId"] });
        links.createIndex("itemId", "itemId");
        links.createIndex("feedId", "feedId");
    } });
    const records = {
        items: { id: "video", metadata: { publishedAt: 100 } },
        feeds: { id: "feed", data: { id: "feed" }, fetchedAt: 100 },
        itemStatuses: { itemId: "video", watched: true, ignored: true, extra: [1] },
        feedUserStates: { feedId: "feed", followed: true, priority: 2, categories: ["coding"] },
        itemFeeds: { itemId: "video", feedId: "feed" },
    };
    for (const [store, record] of Object.entries(records)) await old.put(store, record);
    old.close();
    const db = await openLibrary(name);
    try {
        assert.equal(db.version, 2);
        assert.equal(await db.count("knownAccounts"), 0);
        for (const store of Object.keys(records) as (keyof typeof records)[]) assert.deepEqual(await db.getAll(store), [records[store]]);
        assert.equal(await db.countFromIndex("items", "publishedAt", 100), 1);
        assert.equal(await db.countFromIndex("itemFeeds", "itemId", "video"), 1);
    } finally { db.close(); }
});
