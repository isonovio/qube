import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { createStorage } from "../../../src/storage/indexeddb/transaction.ts";
import { openLibrary } from "../../../src/storage/indexeddb/create.ts";
import { saveItem, setItemFlags } from "../../../src/app/item-operations.ts";
import { setFeedPreferences } from "../../../src/app/feed-operations.ts";

async function database(context: { after: (fn: () => Promise<void>) => void }) {
    const name = `qube-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => { db.close(); await deleteDB(name); });
    return db;
}

function update() {
    return {
        item: { id: "example:item:1", type: "example", metadata: { publishedAt: 100 }, extra: { parts: [{ id: "part1", duration: 90 }] } },
        status: { itemId: "example:item:1", watched: false, ignored: true, type: "example", progress: { position: 45 } },
        feeds: [{ id: "example:feed:1", type: "example", metadata: { name: "Creator" }, extra: [1, 2] }],
        fetchedAt: 200,
    };
}

test("repeated saves deduplicate relationships and preserve feed preferences", async (context) => {
    const db = await database(context);
    const first = update();
    first.feeds.push(first.feeds[0]!);
    await saveItem(createStorage(db), first.item.id, () => first);
    assert.equal(await db.count("itemFeeds"), 1);
    const feedId = first.feeds[0]!.id;
    assert.deepEqual(await db.get("feedUserStates", feedId), { feedId, followed: false, priority: null, categories: [] });
    const extended = { feedId, followed: false, priority: null, categories: [], integrationField: { retained: true } };
    await db.put("feedUserStates", extended);
    await setFeedPreferences(createStorage(db), { feedId, followed: true, priority: 2, categories: ["coding", "coding"] });
    await saveItem(createStorage(db), first.item.id, () => ({ ...first, fetchedAt: 300 }));
    assert.deepEqual(await db.get("feedUserStates", feedId), { ...extended, followed: true, priority: 2, categories: ["coding"] });
    assert.equal(await db.count("items"), 1);
    assert.equal(await db.count("itemFeeds"), 1);
    await assert.rejects(setFeedPreferences(createStorage(db), { feedId, followed: true, priority: 0, categories: [] }), /positive integer/);
});

test("older metadata for a shared feed cannot overwrite its newer name", async (context) => {
    const db = await database(context);
    const newer = update();
    newer.fetchedAt = 500;
    await saveItem(createStorage(db), newer.item.id, () => newer);
    const older = update();
    older.item.id = "example:item:2";
    older.status.itemId = older.item.id;
    older.feeds[0]!.metadata.name = "Old name";
    await saveItem(createStorage(db), older.item.id, () => older);
    assert.equal(await db.count("items"), 2);
    assert.deepEqual((await db.get("feeds", newer.feeds[0]!.id))?.data, newer.feeds[0]);
    assert.equal(await db.count("itemFeeds"), 2);
});
