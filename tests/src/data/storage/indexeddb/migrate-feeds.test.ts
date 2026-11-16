import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { openDB, deleteDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/create.ts";
import { feedKey } from "../../../../../src/data/models/feed.ts";
import { itemKey } from "../../../../../src/data/models/item.ts";

async function legacyDatabase(name: string, corrupt = false) {
    const db = await openDB(name, 7, {
        upgrade(db) {
            db.createObjectStore("itemRecords").createIndex("publishedAt", "metadata.publishedAt");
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
    const identity = { integration: "bilibili", id: "10" };
    const oldId = "bilibili:up:10";
    const metadata = { name: "Creator", url: "https://space.bilibili.com/10", thumbnailUrl: "https://example.com/avatar.png" };
    const creator = { id: oldId, type: "bilibili_up", mid: "10", metadata };
    const status = {
        followed: true,
        priority: 4,
        categoryId: "coding",
        videoCursor: { pageSize: 50, nextPage: 3, total: 200, seenIds: ['["bilibili","BVone"]'] },
        videoHeadIds: ['["bilibili","BVone"]'],
        videosRevision: 9,
        videosFetchedAt: 800,
    };
    await db.put("feeds", { id: oldId, data: creator, fetchedAt: 500 });
    await db.put("feedUserStates", { feedId: oldId, ...status });
    await db.put("categories", { id: "coding", name: "Coding" });
    const item = {
        identity: { integration: "bilibili", id: "BVone" },
        metadata: { creators: [creator], title: "Video", publishedAt: 400 },
        status: { state: "watch_later", parts: { kept: true } },
    };
    await db.put("itemRecords", item, itemKey(item.identity));
    await db.put("itemFeeds", { itemId: itemKey(item.identity), feedId: corrupt ? "missing" : oldId });
    for (const accountId of ["1", "2"]) {
        await db.put("accounts", { integration: "bilibili", accountId, metadata: { name: accountId } });
        await db.put("accountStatuses", { integration: "bilibili", accountId, approvedAt: 1, revision: 3, followedFeedIds: [oldId], historyCursor: { max: 100 } });
    }
    db.close();
    return { identity, metadata, status: { ...status, metadataFetchedAt: 500 }, item };
}

test("version seven preserves feed status, avatars, item creators and multi-account follow references", async () => {
    const name = `feed-migration-${crypto.randomUUID()}`;
    const { item, ...expected } = await legacyDatabase(name);
    const db = await openLibrary(name);
    try {
        assert.equal(db.version, 11);
        assert.deepEqual(await db.getAll("feedRecords"), [expected]);
        assert.deepEqual(await db.getAll("itemFeeds"), [{ itemId: itemKey(item.identity), feedId: feedKey(expected.identity) }]);
        assert.deepEqual(await db.get("itemRecords", itemKey(item.identity)), {
            ...item,
            metadata: { ...item.metadata, creators: [{ ...item.metadata.creators[0], id: feedKey(expected.identity) }] },
        });
        for (const account of await db.getAll("accountRecords")) {
            assert.deepEqual(account, {
                identity: { integration: "bilibili", id: account.identity.id },
                metadata: { name: account.identity.id },
                status: { revision: 3, followedFeedIds: [feedKey(expected.identity)], historyCursor: { max: 100 } },
            });
        }
        assert.deepEqual(await db.getAll("categories"), [{ id: "coding", name: "Coding" }]);
        assert.equal(db.objectStoreNames.contains("feeds" as never), false);
        assert.equal(db.objectStoreNames.contains("feedUserStates" as never), false);
    } finally {
        db.close();
        await deleteDB(name);
    }
});

test("a failure after feed writes rolls the whole upgrade back to version seven", async () => {
    const name = `feed-migration-failure-${crypto.randomUUID()}`;
    const expected = await legacyDatabase(name, true);
    await assert.rejects(openLibrary(name), /migration failed/);
    const db = await openDB(name);
    try {
        assert.equal(db.version, 7);
        assert.equal(db.objectStoreNames.contains("feedRecords"), false);
        assert.equal(await db.count("feeds"), 1);
        const { metadataFetchedAt, ...oldStatus } = expected.status;
        assert.deepEqual(await db.get("feedUserStates", "bilibili:up:10"), { feedId: "bilibili:up:10", ...oldStatus });
        assert.deepEqual(await db.get("itemRecords", itemKey(expected.item.identity)), expected.item);
    } finally {
        db.close();
        await deleteDB(name);
    }
});
