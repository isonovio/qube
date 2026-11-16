import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { openDB, deleteDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/create.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/transaction.ts";
import { itemKey } from "../../../../../src/data/models/item.ts";
import { reconcileMetadata } from "../../../../../integrations/bilibili/models/video-refresh.ts";
import { snapshot, status } from "../../../../integrations/bilibili/fixtures.ts";

async function legacyDatabase(name: string, corrupt = false) {
    const db = await openDB(name, 6, {
        upgrade(db) {
            db.createObjectStore("items", { keyPath: "id" }).createIndex("publishedAt", "metadata.publishedAt");
            db.createObjectStore("itemStatuses", { keyPath: "itemId" });
            const links = db.createObjectStore("itemFeeds", { keyPath: ["itemId", "feedId"] });
            links.createIndex("itemId", "itemId");
            links.createIndex("feedId", "feedId");
            db.createObjectStore("feeds", { keyPath: "id" });
            db.createObjectStore("feedUserStates", { keyPath: "feedId" });
            db.createObjectStore("categories", { keyPath: "id" });
            db.createObjectStore("accounts", { keyPath: ["integration", "accountId"] });
            db.createObjectStore("accountStatuses", { keyPath: ["integration", "accountId"] });
        },
    });
    const metadata = reconcileMetadata(null, snapshot());
    for (const creator of metadata.creators) creator.id = `bilibili:up:${creator.mid}`;
    const userState = status(metadata);
    userState.state = "watch_later";
    userState.parts["101"] = { latestPlayback: { viewedAt: 2000, positionSeconds: 17, durationSeconds: 60, completionReported: false }, completedAt: null };
    const { url, title, thumbnailUrl, publishedAt, ...traits } = metadata;
    const oldId = "bilibili:video:BVexample";
    await db.put("items", { id: oldId, type: "bilibili_video", bvid: "BVexample", metadata: { url, title, thumbnailUrl, publishedAt }, ...traits });
    if (!corrupt) await db.put("itemStatuses", { itemId: oldId, type: "bilibili_video", ...userState });
    await db.put("itemFeeds", { itemId: oldId, feedId: "bilibili:up:10" });
    await db.put("categories", { id: "keep", name: "Keep" });
    await db.put("feeds", { id: "bilibili:up:10", data: metadata.creators[0], fetchedAt: 1000 });
    await db.put("feedUserStates", {
        feedId: "bilibili:up:10",
        followed: true,
        priority: 2,
        categoryId: "keep",
        videoCursor: { nextPage: 2, total: 90, seenIds: [oldId] },
        videoHeadIds: [oldId, "bilibili:video:BVnotstored"],
    });
    db.close();
    for (const creator of metadata.creators) creator.id = JSON.stringify(["bilibili", creator.mid]);
    return { identity: { integration: "bilibili", id: "BVexample" }, metadata, status: userState };
}

test("version six migrates item traits, playback and relationships without duplicate identity or derived display fields", async () => {
    const name = `migration-${crypto.randomUUID()}`;
    const expected = await legacyDatabase(name);
    const db = await openLibrary(name);
    try {
        assert.equal(db.version, 11);
        assert.deepEqual(await createStorage(db).read((access) => access.loadItemRecords()), [expected]);
        assert.deepEqual(await db.getAll("itemFeeds"), [{ itemId: itemKey(expected.identity), feedId: '["bilibili","10"]' }]);
        assert.deepEqual(await db.get("categories", "keep"), { id: "keep", name: "Keep" });
        assert.deepEqual((await db.get("feedRecords", '["bilibili","10"]'))?.status, {
            metadataFetchedAt: 1000,
            followed: true,
            priority: 2,
            categoryId: "keep",
            videoCursor: { nextPage: 2, total: 90, seenIds: [itemKey(expected.identity)] },
            videoHeadIds: [itemKey(expected.identity), itemKey({ integration: "bilibili", id: "BVnotstored" })],
        });
        assert.equal(db.objectStoreNames.contains("items" as never), false);
        assert.equal(db.objectStoreNames.contains("itemStatuses" as never), false);
        assert.equal(await db.countFromIndex("itemRecords", "publishedAt", 500), 1);
    } finally {
        db.close();
        await deleteDB(name);
    }
});

test("failed migration rolls back stores, keys and database version", async () => {
    const name = `migration-failure-${crypto.randomUUID()}`;
    await legacyDatabase(name, true);
    await assert.rejects(openLibrary(name));
    const db = await openDB(name);
    try {
        assert.equal(db.version, 6);
        assert.equal(db.objectStoreNames.contains("itemRecords"), false);
        assert.equal(await db.count("items"), 1);
        assert.equal(await db.count("itemStatuses"), 0);
        assert.deepEqual(await db.getAll("itemFeeds"), [{ itemId: "bilibili:video:BVexample", feedId: "bilibili:up:10" }]);
    } finally {
        db.close();
        await deleteDB(name);
    }
});
