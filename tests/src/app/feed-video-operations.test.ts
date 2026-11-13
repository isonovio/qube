import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../src/storage/indexeddb/create.ts";
import { createStorage } from "../../../src/storage/indexeddb/transaction.ts";
import { saveVideoSnapshot, setItemFlags } from "../../../src/app/item-operations.ts";
import { setFeedPreferences } from "../../../src/app/feed-operations.ts";
import { applyFeedVideos, loadFeedVideos } from "../../../src/app/feed-video-operations.ts";
import type { BilibiliUpStatus } from "../../../integrations/bilibili/models/feed.ts";
import { snapshot } from "../../integrations/bilibili/fixtures.ts";

test("loading by selected feed identity keeps UI proxies out of persisted snapshots", async (context) => {
    const name = `qube-feed-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => { db.close(); await deleteDB(name); });
    const storage = createStorage(db);
    const initial = snapshot();
    await saveVideoSnapshot(storage, initial);
    const feed = initial.creators[0]!;
    await setFeedPreferences(storage, { feedId: feed.id, followed: true });
    const selectedFeed = new Proxy({ ...feed, metadata: new Proxy(feed.metadata, {}) }, {});
    assert.throws(() => structuredClone(selectedFeed), { name: "DataCloneError" });
    context.mock.method(globalThis, "fetch", async (input: string) => {
        const url = new URL(input);
        if (url.pathname === "/x/web-interface/nav") return Response.json({ data: { wbi_img: {
            img_url: `https://example.com/${"a".repeat(32)}.png`,
            sub_url: `https://example.com/${"b".repeat(32)}.png`,
        } } });
        assert.equal(url.searchParams.get("mid"), feed.mid);
        return Response.json({ code: 0, data: { page: { pn: 1, ps: 30, count: 1 }, list: {
            vlist: [{ bvid: "BVnew", title: "New upload", pic: "//example.com/cover.jpg", created: 100 }],
        } } });
    });
    assert.equal(await loadFeedVideos(storage, selectedFeed.id, true), 1);
    const saved = await db.get("items", "bilibili:video:BVnew");
    assert.ok(saved);
    assert.doesNotThrow(() => structuredClone(saved));
    const status = await db.get("feedUserStates", feed.id) as BilibiliUpStatus;
    assert.equal(status.videoCursor?.nextPage, null);
    assert.equal(status.videosRevision, 1);
});

test("feed pages preserve richer metadata and flags and atomically advance the cursor", async (context) => {
    const name = `qube-feed-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => { db.close(); await deleteDB(name); });
    const storage = createStorage(db);
    const initial = snapshot();
    await saveVideoSnapshot(storage, initial);
    const feedId = initial.creators[0]!.id;
    await setFeedPreferences(storage, { feedId, followed: true, priority: 3, categories: ["Test"] });
    await setItemFlags(storage, initial.id, { watched: true, ignored: true });
    const partial = { ...snapshot(2000), parts: [], partsComplete: false, creatorsComplete: false };
    await applyFeedVideos(storage, feedId, 0, { videos: [partial], page: 1, total: 31, hasMore: true });
    const saved = await storage.read((access) => access.loadItemRecord(initial.id));
    assert.equal(saved?.status.watched, true);
    assert.equal(saved?.status.ignored, true);
    assert.ok(saved && "partsComplete" in saved.item);
    assert.equal(saved.item.partsComplete, true);
    const status = await db.get("feedUserStates", feedId) as BilibiliUpStatus;
    assert.equal(status.priority, 3);
    assert.deepEqual(status.categories, ["Test"]);
    assert.equal(status.videoCursor?.nextPage, 2);
    await assert.rejects(applyFeedVideos(storage, feedId, 0, { videos: [], page: 1, total: 0, hasMore: false }), /changed/);
    await assert.rejects(applyFeedVideos(storage, feedId, 1, { videos: [], page: 2, total: 32, hasMore: false }), /changed/);
    const fresh = { ...partial, id: "bilibili:video:BVnew", bvid: "BVnew" };
    await assert.rejects(applyFeedVideos(storage, feedId, 1, { videos: [fresh, partial], page: 2, total: 31, hasMore: false }), /shifted/);
    assert.equal(await db.count("items"), 1);
    assert.deepEqual(await db.get("feedUserStates", feedId), status);
    await applyFeedVideos(storage, feedId, 1, { videos: [fresh], page: 2, total: 31, hasMore: false });
    assert.equal(await db.count("items"), 2);
    assert.equal((await db.get("feedUserStates", feedId) as BilibiliUpStatus).videoCursor?.nextPage, null);
    assert.equal((await db.get("itemStatuses", fresh.id))?.watched, false);
    await setFeedPreferences(storage, { feedId, priority: 7 });
    assert.equal((await db.get("feedUserStates", feedId) as BilibiliUpStatus).videosRevision, 2);
});
