import "fake-indexeddb/auto";

import assert from "node:assert/strict";
import { test } from "node:test";

import { deleteDB } from "idb";

import { itemByKey } from "#src/data/library/queries/items.ts";
import { setFeedPreferences } from "#src/data/library/updates/feed.ts";
import { setItemState } from "#src/data/library/updates/item.ts";
import { feedKey } from "#src/data/models/feed.ts";
import { openLibrary } from "#src/data/storage/indexeddb/open.ts";
import { createStorage } from "#src/data/storage/indexeddb/storage.ts";
import { loadFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/load.ts";
import { loadAllFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/load-all.ts";
import { refreshFeedVideos } from "#integrations/bilibili/app/sync/feed-videos/refresh.ts";
import type { BilibiliUpStatus } from "#integrations/bilibili/data/models/feed.ts";
import { videoKey } from "#integrations/bilibili/data/models/video.ts";
import { asBilibiliVideoRecord } from "#integrations/bilibili/data/models/video-record.ts";
import { applyFeedVideos } from "#integrations/bilibili/data/updates/feed-video.ts";
import { saveVideoSnapshot } from "#integrations/bilibili/data/updates/item.ts";
import { snapshot } from "#tests/integrations/bilibili/fixtures.ts";
import { testLibrary } from "#tests/integrations/bilibili/library.ts";
import { testWriter } from "#tests/src/data/library/fixtures.ts";
test("loading by selected feed identity keeps UI proxies out of persisted snapshots", async (context) => {
    const name = `qube-feed-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const initial = snapshot();
    await saveVideoSnapshot(await testLibrary(storage), initial);
    const feed = initial.creators[0]!;
    await setFeedPreferences(testWriter(storage), { key: feedKey(feed.identity), followed: true });
    const selectedFeed = new Proxy({ ...feed, metadata: new Proxy(feed.metadata, {}) }, {});
    assert.throws(() => structuredClone(selectedFeed), {
        name: "DataCloneError",
    });
    context.mock.method(globalThis, "fetch", async (input: string) => {
        const url = new URL(input);
        if (url.pathname === "/x/web-interface/nav")
            return Response.json({
                data: {
                    wbi_img: {
                        img_url: `https://example.com/${"a".repeat(32)}.png`,
                        sub_url: `https://example.com/${"b".repeat(32)}.png`,
                    },
                },
            });
        assert.equal(url.searchParams.get("mid"), feed.identity.id);
        return Response.json({
            code: 0,
            data: {
                page: { pn: 1, ps: 50, count: 1 },
                list: {
                    vlist: [
                        {
                            bvid: "BVnew",
                            title: "New upload",
                            pic: "//example.com/cover.jpg",
                            created: 100,
                        },
                    ],
                },
            },
        });
    });
    assert.equal(await loadFeedVideos(await testLibrary(storage), feedKey(selectedFeed.identity), true), 1);
    const saved = await db.get("itemRecords", videoKey("BVnew"));
    assert.ok(saved);
    assert.doesNotThrow(() => structuredClone(saved));
    const status = (await db.get("feedRecords", feedKey(feed.identity)))?.status as BilibiliUpStatus;
    assert.equal(status.uploads.history?.nextPage, null);
    assert.equal(status.uploads.revision, 1);
});
test("feed pages preserve richer metadata and flags and atomically advance the cursor", async (context) => {
    const name = `qube-feed-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const initial = snapshot();
    await saveVideoSnapshot(await testLibrary(storage), initial);
    const feedId = feedKey(initial.creators[0]!.identity);
    await db.put("categories", { id: "Test", name: "Test" });
    await setFeedPreferences(testWriter(storage), {
        key: feedId,
        followed: true,
        priority: 3,
        categoryId: "Test",
    });
    await setItemState(testWriter(storage), videoKey(initial.bvid), "ignored");
    const partial = {
        ...snapshot(2000),
        parts: [],
        partsComplete: false,
        creatorsComplete: false,
    };
    partial.creators[0]!.metadata.name = "Updated creator";
    await applyFeedVideos(await testLibrary(storage), feedId, 0, {
        videos: [partial],
        page: 1,
        total: 31,
        hasMore: true,
        pageSize: 30,
    });
    const saved = itemByKey(await storage.snapshot(), videoKey(initial.bvid));
    assert.equal(saved?.status.state, "ignored");
    assert.ok(saved);
    assert.equal(asBilibiliVideoRecord(saved).metadata.parts.complete, true);
    const status = (await db.get("feedRecords", feedId))?.status as BilibiliUpStatus;
    assert.equal(status.priority, 3);
    assert.deepEqual(status.categoryId, "Test");
    assert.equal(status.uploads.history?.nextPage, 2);
    assert.equal((await db.get("feedRecords", feedId))?.metadata.name, "Updated creator");
    await assert.rejects(
        applyFeedVideos(await testLibrary(storage), feedId, 0, {
            videos: [],
            page: 1,
            total: 0,
            hasMore: false,
            pageSize: 30,
        }),
        /changed/,
    );
    await assert.rejects(
        applyFeedVideos(await testLibrary(storage), feedId, 1, {
            videos: [],
            page: 2,
            total: 32,
            hasMore: false,
            pageSize: 30,
        }),
        /changed/,
    );
    const fresh = { ...partial, bvid: "BVnew" };
    await assert.rejects(
        applyFeedVideos(await testLibrary(storage), feedId, 1, {
            videos: [fresh, partial],
            page: 2,
            total: 31,
            hasMore: false,
            pageSize: 30,
        }),
        /shifted/,
    );
    assert.equal(await db.count("itemRecords"), 1);
    assert.deepEqual((await db.get("feedRecords", feedId))?.status, status);
    await applyFeedVideos(await testLibrary(storage), feedId, 1, {
        videos: [fresh],
        page: 2,
        total: 31,
        hasMore: false,
        pageSize: 30,
    });
    assert.equal(await db.count("itemRecords"), 2);
    assert.equal(((await db.get("feedRecords", feedId))?.status as BilibiliUpStatus).uploads.history?.nextPage, null);
    assert.equal((await db.get("itemRecords", videoKey(fresh.bvid)))?.status?.state, "unwatched");
    await setFeedPreferences(testWriter(storage), { key: feedId, priority: 7 });
    assert.equal(((await db.get("feedRecords", feedId))?.status as BilibiliUpStatus).uploads.revision, 2);
});
test("load all feeds pages until the end and catch-up retains the older cursor", async (context) => {
    const name = `qube-feed-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const initial = snapshot();
    await saveVideoSnapshot(await testLibrary(storage), initial);
    const feedId = feedKey(initial.creators[0]!.identity);
    await setFeedPreferences(testWriter(storage), { key: feedId, followed: true });
    let refresh = false;
    let keyRequests = 0;
    const requested: number[] = [];
    context.mock.method(globalThis, "fetch", async (input: string) => {
        const url = new URL(input);
        if (url.pathname.endsWith("/nav")) keyRequests++;
        if (url.pathname.endsWith("/nav"))
            return Response.json({
                data: {
                    wbi_img: {
                        img_url: `https://example.com/${"a".repeat(32)}.png`,
                        sub_url: `https://example.com/${"b".repeat(32)}.png`,
                    },
                },
            });
        const page = Number(url.searchParams.get("pn"));
        requested.push(page);
        const ids = page === 1 ? Array.from({ length: 50 }, (_, i) => `BV${refresh ? "new" : "old"}${i}`) : ["BVold0"];
        if (!refresh && page === 2) ids[0] = "BVlast";
        return Response.json({
            code: 0,
            data: {
                page: { pn: page, ps: 50, count: 51 },
                list: {
                    vlist: ids.map((bvid) => ({
                        bvid,
                        title: bvid,
                        created: 100,
                    })),
                },
            },
        });
    });
    const progress: number[] = [];
    await loadAllFeedVideos(
        await testLibrary(storage),
        feedId,
        async (loaded) => {
            progress.push(loaded);
        },
        () => false,
    );
    assert.deepEqual(progress, [50, 51]);
    assert.equal(keyRequests, 1);
    assert.deepEqual(requested, [1, 2]);
    const before = (await db.get("feedRecords", feedId))?.status as BilibiliUpStatus;
    assert.equal(before.uploads.history?.nextPage, null);
    refresh = true;
    requested.length = 0;
    const heads: (string[] | null)[] = [];
    await refreshFeedVideos(
        await testLibrary(storage),
        feedId,
        async () => {
            heads.push(((await db.get("feedRecords", feedId))?.status as BilibiliUpStatus).uploads.headIds);
        },
        () => false,
    );
    assert.deepEqual(requested, [1, 2]);
    assert.deepEqual(heads[0], before.uploads.headIds);
    assert.equal(heads[1]?.[0], videoKey("BVnew0"));
    const after = (await db.get("feedRecords", feedId))?.status as BilibiliUpStatus;
    assert.deepEqual(after.uploads.history, before.uploads.history);
    assert.equal(await db.count("itemRecords"), 102);
    requested.length = 0;
    await refreshFeedVideos(
        await testLibrary(storage),
        feedId,
        async () => {},
        () => false,
    );
    assert.deepEqual(requested, [1]);
    let stopped = false;
    requested.length = 0;
    await loadAllFeedVideos(
        await testLibrary(storage),
        feedId,
        async () => {
            stopped = true;
        },
        () => stopped,
    );
    assert.deepEqual(requested, [1]);
    assert.equal(((await db.get("feedRecords", feedId))?.status as BilibiliUpStatus).uploads.history?.nextPage, 2);
});
test("interrupted automatic feed refresh retries the gap without advancing its head marker", async (context) => {
    const name = `qube-feed-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const initial = snapshot();
    await saveVideoSnapshot(await testLibrary(storage), initial);
    const feedId = feedKey(initial.creators[0]!.identity);
    await setFeedPreferences(testWriter(storage), { key: feedId, followed: true });
    await applyFeedVideos(await testLibrary(storage), feedId, 0, {
        videos: [initial],
        page: 1,
        total: 1,
        hasMore: false,
        pageSize: 30,
    });
    const old = (await db.get("feedRecords", feedId))?.status as BilibiliUpStatus;
    let requests = 0;
    context.mock.method(globalThis, "fetch", async (input: string) => {
        const url = new URL(input);
        if (url.pathname.endsWith("/nav"))
            return Response.json({
                data: {
                    wbi_img: {
                        img_url: `https://example.com/${"a".repeat(32)}.png`,
                        sub_url: `https://example.com/${"b".repeat(32)}.png`,
                    },
                },
            });
        requests++;
        assert.equal(url.searchParams.get("pn"), "1");
        return Response.json({
            code: 0,
            data: {
                page: { pn: 1, ps: 50, count: 51 },
                list: {
                    vlist: Array.from({ length: 50 }, (_, i) => ({
                        bvid: `BVnew${i}`,
                        title: "New",
                        created: 100,
                    })),
                },
            },
        });
    });
    let stopped = false;
    for (let attempt = 0; attempt < 2; attempt++) {
        stopped = false;
        await refreshFeedVideos(
            await testLibrary(storage),
            feedId,
            async () => {
                stopped = true;
            },
            () => stopped,
        );
        const current = (await db.get("feedRecords", feedId))?.status as BilibiliUpStatus;
        assert.deepEqual(current.uploads.headIds, old.uploads.headIds);
        assert.deepEqual(current.uploads.history, old.uploads.history);
    }
    assert.equal(requests, 2);
    assert.equal(await db.count("itemRecords"), 51);
});
test("older uploads retain the page size of an existing cursor", async (context) => {
    const db = await openLibrary(`qube-feed-${crypto.randomUUID()}`);
    context.after(async () => {
        const name = db.name;
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const initial = snapshot();
    await saveVideoSnapshot(await testLibrary(storage), initial);
    const feedId = feedKey(initial.creators[0]!.identity);
    await setFeedPreferences(testWriter(storage), { key: feedId, followed: true });
    await applyFeedVideos(await testLibrary(storage), feedId, 0, {
        videos: [initial],
        page: 1,
        total: 31,
        hasMore: true,
        pageSize: 30,
    });
    const status = (await db.get("feedRecords", feedId))?.status as BilibiliUpStatus;
    Reflect.deleteProperty(status.uploads.history!, "pageSize");
    await db.put("feedRecords", { ...(await db.get("feedRecords", feedId))!, status }, feedId);
    await loadFeedVideos(await testLibrary(storage), feedId, false, async (feed, page, pageSize) => {
        assert.equal(page, 2);
        assert.equal(pageSize, 30);
        return { videos: [], page, pageSize, total: 31, hasMore: false };
    });
    assert.equal(((await db.get("feedRecords", feedId))?.status as BilibiliUpStatus).uploads.history?.nextPage, null);
});
