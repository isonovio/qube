import { loadFeedVideos } from "../../../../integrations/bilibili/adapters/feed-videos.ts";
import { loadAllFeedVideos } from "../../../../integrations/bilibili/adapters/load-all-feed-videos.ts";
import { refreshFeedVideos } from "../../../../integrations/bilibili/adapters/refresh-feed-videos.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../src/data/storage/indexeddb/create.ts";
import { createStorage } from "../../../../src/data/storage/indexeddb/transaction.ts";
import { saveVideoSnapshot } from "../../../../integrations/bilibili/data/item.ts";
import { setItemState } from "../../../../src/data/updates/item.ts";
import { setFeedPreferences } from "../../../../src/data/updates/feed.ts";
import {
    applyFeedVideos,
    feedVideosAccess,
} from "../../../../integrations/bilibili/data/feed-video.ts";
import type { BilibiliUpStatus } from "../../../../integrations/bilibili/models/feed.ts";
import { snapshot } from "../fixtures.ts";

test("loading by selected feed identity keeps UI proxies out of persisted snapshots", async (context) => {
    const name = `qube-feed-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const initial = snapshot();
    await saveVideoSnapshot(storage, initial);
    const feed = initial.creators[0]!;
    await setFeedPreferences(storage, { feedId: feed.id, followed: true });
    const selectedFeed = new Proxy(
        { ...feed, metadata: new Proxy(feed.metadata, {}) },
        {},
    );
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
        assert.equal(url.searchParams.get("mid"), feed.mid);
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
    assert.equal(
        await loadFeedVideos(feedVideosAccess(storage), selectedFeed.id, true),
        1,
    );
    const saved = await db.get("items", "bilibili:video:BVnew");
    assert.ok(saved);
    assert.doesNotThrow(() => structuredClone(saved));
    const status = (await db.get(
        "feedUserStates",
        feed.id,
    )) as BilibiliUpStatus;
    assert.equal(status.videoCursor?.nextPage, null);
    assert.equal(status.videosRevision, 1);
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
    await saveVideoSnapshot(storage, initial);
    const feedId = initial.creators[0]!.id;
    await db.put("categories", { id: "Test", name: "Test" });
    await setFeedPreferences(storage, {
        feedId,
        followed: true,
        priority: 3,
        categoryId: "Test",
    });
    await setItemState(storage, initial.id, "ignored");
    const partial = {
        ...snapshot(2000),
        parts: [],
        partsComplete: false,
        creatorsComplete: false,
    };
    await applyFeedVideos(storage, feedId, 0, {
        videos: [partial],
        page: 1,
        total: 31,
        hasMore: true,
    });
    const saved = await storage.read((access) =>
        access.loadItemRecord(initial.id),
    );
    assert.equal(saved?.status.state, "ignored");
    assert.ok(saved && "partsComplete" in saved.item);
    assert.equal(saved.item.partsComplete, true);
    const status = (await db.get("feedUserStates", feedId)) as BilibiliUpStatus;
    assert.equal(status.priority, 3);
    assert.deepEqual(status.categoryId, "Test");
    assert.equal(status.videoCursor?.nextPage, 2);
    await assert.rejects(
        applyFeedVideos(storage, feedId, 0, {
            videos: [],
            page: 1,
            total: 0,
            hasMore: false,
        }),
        /changed/,
    );
    await assert.rejects(
        applyFeedVideos(storage, feedId, 1, {
            videos: [],
            page: 2,
            total: 32,
            hasMore: false,
        }),
        /changed/,
    );
    const fresh = { ...partial, id: "bilibili:video:BVnew", bvid: "BVnew" };
    await assert.rejects(
        applyFeedVideos(storage, feedId, 1, {
            videos: [fresh, partial],
            page: 2,
            total: 31,
            hasMore: false,
        }),
        /shifted/,
    );
    assert.equal(await db.count("items"), 1);
    assert.deepEqual(await db.get("feedUserStates", feedId), status);
    await applyFeedVideos(storage, feedId, 1, {
        videos: [fresh],
        page: 2,
        total: 31,
        hasMore: false,
    });
    assert.equal(await db.count("items"), 2);
    assert.equal(
        ((await db.get("feedUserStates", feedId)) as BilibiliUpStatus)
            .videoCursor?.nextPage,
        null,
    );
    assert.equal((await db.get("itemStatuses", fresh.id))?.state, "unwatched");
    await setFeedPreferences(storage, { feedId, priority: 7 });
    assert.equal(
        ((await db.get("feedUserStates", feedId)) as BilibiliUpStatus)
            .videosRevision,
        2,
    );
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
    await saveVideoSnapshot(storage, initial);
    const feedId = initial.creators[0]!.id;
    await setFeedPreferences(storage, { feedId, followed: true });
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
        const ids =
            page === 1
                ? Array.from(
                      { length: 50 },
                      (_, i) => `BV${refresh ? "new" : "old"}${i}`,
                  )
                : ["BVold0"];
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
        feedVideosAccess(storage),
        feedId,
        async (loaded) => {
            progress.push(loaded);
        },
        () => false,
    );
    assert.deepEqual(progress, [50, 51]);
    assert.equal(keyRequests, 1);
    assert.deepEqual(requested, [1, 2]);
    const before = (await db.get("feedUserStates", feedId)) as BilibiliUpStatus;
    assert.equal(before.videoCursor?.nextPage, null);
    refresh = true;
    requested.length = 0;
    const heads: (string[] | undefined)[] = [];
    await refreshFeedVideos(
        feedVideosAccess(storage),
        feedId,
        async () => {
            heads.push(
                ((await db.get("feedUserStates", feedId)) as BilibiliUpStatus)
                    .videoHeadIds,
            );
        },
        () => false,
    );
    assert.deepEqual(requested, [1, 2]);
    assert.deepEqual(heads[0], before.videoHeadIds);
    assert.equal(heads[1]?.[0], "bilibili:video:BVnew0");
    const after = (await db.get("feedUserStates", feedId)) as BilibiliUpStatus;
    assert.deepEqual(after.videoCursor, before.videoCursor);
    assert.equal(await db.count("items"), 102);
    requested.length = 0;
    await refreshFeedVideos(
        feedVideosAccess(storage),
        feedId,
        async () => {},
        () => false,
    );
    assert.deepEqual(requested, [1]);
    let stopped = false;
    requested.length = 0;
    await loadAllFeedVideos(
        feedVideosAccess(storage),
        feedId,
        async () => {
            stopped = true;
        },
        () => stopped,
    );
    assert.deepEqual(requested, [1]);
    assert.equal(
        ((await db.get("feedUserStates", feedId)) as BilibiliUpStatus)
            .videoCursor?.nextPage,
        2,
    );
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
    await saveVideoSnapshot(storage, initial);
    const feedId = initial.creators[0]!.id;
    await setFeedPreferences(storage, { feedId, followed: true });
    await applyFeedVideos(storage, feedId, 0, {
        videos: [initial],
        page: 1,
        total: 1,
        hasMore: false,
    });
    const old = (await db.get("feedUserStates", feedId)) as BilibiliUpStatus;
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
            feedVideosAccess(storage),
            feedId,
            async () => {
                stopped = true;
            },
            () => stopped,
        );
        const current = (await db.get(
            "feedUserStates",
            feedId,
        )) as BilibiliUpStatus;
        assert.deepEqual(current.videoHeadIds, old.videoHeadIds);
        assert.deepEqual(current.videoCursor, old.videoCursor);
    }
    assert.equal(requests, 2);
    assert.equal(await db.count("items"), 51);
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
    await saveVideoSnapshot(storage, initial);
    const feedId = initial.creators[0]!.id;
    await setFeedPreferences(storage, { feedId, followed: true });
    await applyFeedVideos(storage, feedId, 0, {
        videos: [initial],
        page: 1,
        total: 31,
        hasMore: true,
    });
    const status = (await db.get("feedUserStates", feedId)) as BilibiliUpStatus;
    delete status.videoCursor!.pageSize;
    await db.put("feedUserStates", status);
    await loadFeedVideos(
        feedVideosAccess(storage),
        feedId,
        false,
        async (feed, page, pageSize) => {
            assert.equal(page, 2);
            assert.equal(pageSize, 30);
            return { videos: [], page, pageSize, total: 31, hasMore: false };
        },
    );
    assert.equal(
        ((await db.get("feedUserStates", feedId)) as BilibiliUpStatus)
            .videoCursor?.nextPage,
        null,
    );
});
