import { testWriter } from "../../../../src/data/library/fixtures.ts";
import { testLibrary, readAccountStatus } from "../../library.ts";
import "fake-indexeddb/auto";
import { deleteDB } from "idb";
import assert from "node:assert/strict";
import { test } from "node:test";
import { historySnapshot, historyVideoUpdate } from "../../../../../integrations/bilibili/api/adapters/history/convert.ts";
import type { HistoryPage } from "../../../../../integrations/bilibili/api/endpoints/history.ts";
import { loadHistory, nextAccountStatus } from "../../../../../integrations/bilibili/app/sync/history/load.ts";
import type { BilibiliAccountStatus } from "../../../../../integrations/bilibili/data/models/account.ts";
import { videoKey } from "../../../../../integrations/bilibili/data/models/video.ts";
import { applyVideoUpdates } from "../../../../../integrations/bilibili/data/updates/history.ts";
import { saveVideoSnapshot } from "../../../../../integrations/bilibili/data/updates/item.ts";
import type { Storage } from "../../../../../src/data/library/access.ts";
import { approveAccount } from "../../../../../src/data/library/updates/account.ts";
import { setItemState } from "../../../../../src/data/library/updates/item.ts";
import { itemKey } from "../../../../../src/data/models/item.ts";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";
import { snapshot } from "../../fixtures.ts";
import { readItems } from "../../read-items.ts";
async function applyPage(storage: Storage, accountId: string, page: HistoryPage, previous: BilibiliAccountStatus | null, restart: boolean, fetchedAt: number) {
    const stored = await readAccountStatus(storage, {
        id: accountId,
        integration: "bilibili",
    });
    const initial: BilibiliAccountStatus = {
        revision: 0,
        history: {
            latestViewedAt: null,
            cursor: null,
            seenCursors: [],
            pages: 0,
            stopReason: "",
        },
        followings: {
            feedIds: [],
            fetchedAt: null,
        },
        dynamics: {
            coverage: null,
            pending: null,
        },
    };
    const next = nextAccountStatus(previous ?? initial, page, restart);
    await applyVideoUpdates(
        await testLibrary(storage),
        { integration: "bilibili", id: accountId },
        next,
        page.records.map((row) => historyVideoUpdate(row, fetchedAt)),
    );
    return next;
}
function page(): HistoryPage {
    return {
        received: 1,
        invalid: 0,
        unsupported: 0,
        nextCursor: { max: 5, viewAt: 100, business: "archive" },
        records: [
            {
                identifier: "BVexample",
                title: "History title",
                author: "Creator",
                authorId: "10",
                part: 1,
                contentId: "101",
                positionSeconds: 60,
                durationSeconds: 60,
                completionReported: true,

                viewedAt: 1000,
            },
        ],
    };
}
async function setup(context: { after: (fn: () => Promise<void>) => void }) {
    const db = await openLibrary(`qube-history-${crypto.randomUUID()}`);
    context.after(async () => {
        db.close();
        await deleteDB(db.name);
    });
    const storage = createStorage(db);
    await approveAccount(await testLibrary(storage), { integration: "bilibili", id: "1" }, "One");
    return { db, storage };
}
test("history, account checkpoint and flags survive reopening; repeated imports deduplicate", async (context) => {
    const { db, storage } = await setup(context);
    const first = await applyPage(storage, "1", page(), null, true, 2000);
    let [record] = await readItems(storage);
    assert.equal(record!.status.state, "unwatched");
    assert.equal(record!.metadata.publishedAt, null);
    assert.equal(record!.metadata.parts.complete, false);
    assert.equal((await db.get("feedRecords", '["bilibili","10"]'))?.status?.followed, false);
    await setItemState(testWriter(storage), itemKey(record!.identity), "ignored");
    const next = await applyPage(storage, "1", page(), first, true, 3000);
    assert.equal(next.revision, 2);
    db.close();
    const reopened = await openLibrary(db.name);
    context.after(() => reopened.close());
    [record] = await readItems(createStorage(reopened));
    assert.equal(record!.status.state, "ignored");
    assert.equal(Object.keys(record!.status.playback.parts).length, 1);
    assert.deepEqual((await reopened.get("accountRecords", '["bilibili","1"]'))?.status, next);
});
test("history preserves richer metadata and watch later; accounts share items but not cursors", async (context) => {
    const { db, storage } = await setup(context);
    const saved = await saveVideoSnapshot(await testLibrary(storage), snapshot());
    await setItemState(testWriter(storage), itemKey(saved.identity), "watch_later");
    const first = await applyPage(storage, "1", page(), null, true, 2000);
    await approveAccount(await testLibrary(storage), { integration: "bilibili", id: "2" }, "Two");
    const otherPage = page();
    otherPage.nextCursor!.max = 8;
    await applyPage(storage, "2", otherPage, null, true, 3000);
    const [record] = await readItems(storage);
    assert.deepEqual(record!.metadata, saved.metadata);
    assert.equal(record!.status.state, "watch_later");
    assert.equal(record!.status.playback.parts["101"]!.reportedCompletedAt, 1000);
    assert.equal("history" in record!.status, false);
    assert.equal(await db.count("itemRecords"), 1);
    assert.deepEqual((await db.get("accountRecords", '["bilibili","1"]'))?.status, first);
});
test("unknown accounts and stale checkpoints cannot write; failed pages roll back items and checkpoint", async (context) => {
    const { db, storage } = await setup(context);
    await assert.rejects(applyPage(storage, "unknown", page(), null, true, 2000), /Confirm/);
    const first = await applyPage(storage, "1", page(), null, true, 2000);
    const stores = ["itemRecords", "feedRecords", "accountRecords"] as const;
    const before = await Promise.all(stores.map((store) => db.getAll(store)));
    await assert.rejects(applyPage(storage, "1", page(), null, true, 2000), /another tab/);
    const broken = page();
    broken.records = [
        { ...broken.records[0]!, identifier: "BVnew" },
        { ...broken.records[0]!, authorId: "bad", identifier: "BVbad" },
    ];
    // A missing status is corrupt existing data, encountered after the first row has written.
    await db.put(
        "itemRecords",
        { identity: { integration: "bilibili", id: "BVbad" }, metadata: historySnapshot(broken.records[1]!, 3000).metadata, status: { state: "unwatched" } },
        videoKey("BVbad"),
    );
    await assert.rejects(applyPage(storage, "1", broken, first, false, 3000), /Unsupported/);
    await db.delete("itemRecords", videoKey("BVbad"));
    assert.deepEqual(await Promise.all(stores.map((store) => db.getAll(store))), before);
});
test("repeated and empty pages stop without deleting retained history", async (context) => {
    const { storage } = await setup(context);
    const first = await applyPage(storage, "1", page(), null, true, 2000);
    const repeated = await applyPage(storage, "1", page(), first, false, 3000);
    assert.equal(repeated.history.cursor, null);
    assert.match(repeated.history.stopReason, /repeated/);
    const empty = await applyPage(
        storage,
        "1",
        {
            records: [],
            received: 0,
            invalid: 0,
            unsupported: 0,
            nextCursor: null,
        },
        repeated,
        true,
        4000,
    );
    assert.equal(empty.history.cursor, null);
    assert.equal((await readItems(storage)).length, 1);
});
test("concurrent page imports accept one checkpoint advance", async (context) => {
    const { storage } = await setup(context);
    const outcomes = await Promise.allSettled([applyPage(storage, "1", page(), null, true, 2000), applyPage(storage, "1", page(), null, true, 2000)]);
    assert.equal(outcomes.filter((outcome) => outcome.status === "fulfilled").length, 1);
    assert.equal(outcomes.filter((outcome) => outcome.status === "rejected").length, 1);
});
test("resume sends the saved account cursor and commits only after final account verification", async (context) => {
    const { db, storage } = await setup(context);
    const first = await applyPage(storage, "1", page(), null, true, 2000);
    const nav = { code: 0, data: { isLogin: true, mid: 1, uname: "One" } };
    let responses = [nav, nav, { code: 0, data: { list: [] } }, { code: -101 }];
    const urls: string[] = [];
    context.mock.method(globalThis, "fetch", async (url: string | URL | Request) => {
        urls.push(String(url));
        return new Response(JSON.stringify(responses.shift()));
    });
    await assert.rejects(loadHistory(await testLibrary(storage), { mode: "resume" }), /Sign in/);
    assert.deepEqual((await db.get("accountRecords", '["bilibili","1"]'))?.status, first);
    responses = [nav, nav, { code: 0, data: { list: [] } }, nav];
    const resumed = await loadHistory(await testLibrary(storage), {
        mode: "resume",
    });
    assert.equal(new URL(urls[2]!).searchParams.get("max"), "5");
    assert.equal(resumed.accountStatus.history.cursor, null);
});
test("history fills a missing thumbnail without overwriting richer metadata or an existing cover", async (context) => {
    const { storage } = await setup(context);
    const saved = await saveVideoSnapshot(await testLibrary(storage), snapshot());
    const source = page();
    source.records[0]!.thumbnailUrl = "https://i0.hdslb.com/history.jpg";
    const first = await applyPage(storage, "1", source, null, true, 2000);
    let [record] = await readItems(storage);
    assert.equal(record!.metadata.thumbnailUrl, source.records[0]!.thumbnailUrl);
    assert.equal(record!.metadata.title, saved.metadata.title);
    assert.equal(record!.metadata.publishedAt, saved.metadata.publishedAt);
    source.records[0]!.thumbnailUrl = "https://i0.hdslb.com/older.jpg";
    await applyPage(storage, "1", source, first, true, 3000);
    [record] = await readItems(storage);
    assert.equal(record!.metadata.thumbnailUrl, "https://i0.hdslb.com/history.jpg");
});
test("invalid incoming snapshots roll back earlier history writes and the account cursor", async (context) => {
    const { db, storage } = await setup(context);
    const before = await Promise.all([db.getAll("itemRecords"), db.getAll("feedRecords"), db.getAll("accountRecords")]);
    const source = page();
    const updates = source.records.map((row) => historyVideoUpdate(row, 2000));
    const invalid = historyVideoUpdate({ ...source.records[0]!, identifier: "BVinvalid" }, 2000);
    invalid.snapshot.bvid = "";
    const next = nextAccountStatus(
        {
            revision: 0,
            history: {
                latestViewedAt: null,
                cursor: null,
                seenCursors: [],
                pages: 0,
                stopReason: "",
            },
            followings: {
                feedIds: [],
                fetchedAt: null,
            },
            dynamics: {
                coverage: null,
                pending: null,
            },
        },
        source,
        true,
    );
    await assert.rejects(applyVideoUpdates(await testLibrary(storage), { integration: "bilibili", id: "1" }, next, [...updates, invalid]), /Invalid video snapshot/);
    assert.deepEqual(await Promise.all([db.getAll("itemRecords"), db.getAll("feedRecords"), db.getAll("accountRecords")]), before);
});
