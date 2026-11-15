import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../src/data/storage/indexeddb/create.ts";
import { createStorage } from "../../../../src/data/storage/indexeddb/transaction.ts";
import { approveAccount } from "../../../../src/data/updates/account.ts";
import {
    applyVideoUpdates,
    historyAccess,
} from "../../../../integrations/bilibili/data/source.ts";
import {
    loadHistory,
    nextAccountStatus,
} from "../../../../integrations/bilibili/adapters/history.ts";
import {
    historyItem,
    historyStatus,
} from "../../../../integrations/bilibili/adapters/history-update.ts";
import type { Storage } from "../../../../src/data/storage/access.ts";
import type { BilibiliAccountStatus } from "../../../../integrations/bilibili/models/account.ts";

async function applyPage(
    storage: Storage,
    accountId: string,
    page: HistoryPage,
    previous: BilibiliAccountStatus | null,
    restart: boolean,
    fetchedAt: number,
) {
    const stored = await historyAccess(storage).loadAccountStatus({
        id: accountId,
        name: null,
    });
    const initial: BilibiliAccountStatus = {
        integration: "bilibili",
        accountId,
        approvedAt: stored?.approvedAt ?? 0,
        revision: 0,
        historyCursor: null,
        historySeenCursors: [],
        historyPages: 0,
        historyStopReason: "",
    };
    const next = nextAccountStatus(previous ?? initial, page, restart);
    await applyVideoUpdates(
        storage,
        next,
        page.records.map((row) => ({
            item: historyItem(row, fetchedAt),
            status: historyStatus(row),
        })),
    );
    return next;
}
import {
    loadSavedItems,
    saveVideoSnapshot,
} from "../../../../integrations/bilibili/data/item.ts";
import { setItemState } from "../../../../src/data/updates/item.ts";
import type { HistoryPage } from "../../../../integrations/bilibili/apis/history.ts";
import { snapshot } from "../fixtures.ts";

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
                progress: 1,
                viewedAt: 1000,
                publishedAt: null,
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
    await approveAccount(
        storage,
        { integration: "bilibili", accountId: "1" },
        "One",
    );
    return { db, storage };
}

test("history, account checkpoint and flags survive reopening; repeated imports deduplicate", async (context) => {
    const { db, storage } = await setup(context);
    const first = await applyPage(storage, "1", page(), null, true, 2000);
    let [record] = await loadSavedItems(storage);
    assert.equal(record!.status.state, "unwatched");
    assert.equal(record!.item.metadata.publishedAt, null);
    assert.equal(record!.item.partsComplete, false);
    assert.equal(
        (await db.get("feedUserStates", "bilibili:up:10"))?.followed,
        false,
    );
    await setItemState(storage, record!.item.id, "ignored");
    const next = await applyPage(storage, "1", page(), first, true, 3000);
    assert.equal(next.revision, 2);
    db.close();
    const reopened = await openLibrary(db.name);
    context.after(() => reopened.close());
    [record] = await loadSavedItems(createStorage(reopened));
    assert.equal(record!.status.state, "ignored");
    assert.equal(Object.keys(record!.status.parts).length, 1);
    assert.deepEqual(
        await reopened.get("accountStatuses", ["bilibili", "1"]),
        next,
    );
});

test("history preserves richer metadata and watch later; accounts share items but not cursors", async (context) => {
    const { db, storage } = await setup(context);
    const saved = await saveVideoSnapshot(storage, snapshot());
    await setItemState(storage, saved.item.id, "watch_later");
    const first = await applyPage(storage, "1", page(), null, true, 2000);
    await approveAccount(
        storage,
        { integration: "bilibili", accountId: "2" },
        "Two",
    );
    const otherPage = page();
    otherPage.nextCursor!.max = 8;
    await applyPage(storage, "2", otherPage, null, true, 3000);
    const [record] = await loadSavedItems(storage);
    assert.deepEqual(record!.item, saved.item);
    assert.equal(record!.status.state, "watch_later");
    assert.equal(record!.status.parts["101"]!.reportedCompletedAt, 1000);
    assert.equal("history" in record!.status, false);
    assert.equal(await db.count("items"), 1);
    assert.deepEqual(await db.get("accountStatuses", ["bilibili", "1"]), first);
});

test("unknown accounts and stale checkpoints cannot write; failed pages roll back items and checkpoint", async (context) => {
    const { db, storage } = await setup(context);
    await assert.rejects(
        applyPage(storage, "unknown", page(), null, true, 2000),
        /Confirm/,
    );
    const first = await applyPage(storage, "1", page(), null, true, 2000);
    const stores = [
        "items",
        "itemStatuses",
        "feeds",
        "itemFeeds",
        "feedUserStates",
        "accountStatuses",
    ] as const;
    const before = await Promise.all(stores.map((store) => db.getAll(store)));
    await assert.rejects(
        applyPage(storage, "1", page(), null, true, 2000),
        /another tab/,
    );
    const broken = page();
    broken.records = [
        { ...broken.records[0]!, identifier: "BVnew" },
        { ...broken.records[0]!, authorId: "bad", identifier: "BVbad" },
    ];
    // A missing status is corrupt existing data, encountered after the first row has written.
    await db.put("items", { id: "bilibili:video:BVbad" });
    await assert.rejects(
        applyPage(storage, "1", broken, first, false, 3000),
        /inconsistent/,
    );
    await db.delete("items", "bilibili:video:BVbad");
    assert.deepEqual(
        await Promise.all(stores.map((store) => db.getAll(store))),
        before,
    );
});

test("repeated and empty pages stop without deleting retained history", async (context) => {
    const { storage } = await setup(context);
    const first = await applyPage(storage, "1", page(), null, true, 2000);
    const repeated = await applyPage(storage, "1", page(), first, false, 3000);
    assert.equal(repeated.historyCursor, null);
    assert.match(repeated.historyStopReason, /repeated/);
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
    assert.equal(empty.historyCursor, null);
    assert.equal((await loadSavedItems(storage)).length, 1);
});

test("concurrent page imports accept one checkpoint advance", async (context) => {
    const { storage } = await setup(context);
    const outcomes = await Promise.allSettled([
        applyPage(storage, "1", page(), null, true, 2000),
        applyPage(storage, "1", page(), null, true, 2000),
    ]);
    assert.equal(
        outcomes.filter((outcome) => outcome.status === "fulfilled").length,
        1,
    );
    assert.equal(
        outcomes.filter((outcome) => outcome.status === "rejected").length,
        1,
    );
});

test("resume sends the saved account cursor and commits only after final account verification", async (context) => {
    const { db, storage } = await setup(context);
    const first = await applyPage(storage, "1", page(), null, true, 2000);
    const nav = { code: 0, data: { isLogin: true, mid: 1, uname: "One" } };
    let responses = [nav, nav, { code: 0, data: { list: [] } }, { code: -101 }];
    const urls: string[] = [];
    context.mock.method(
        globalThis,
        "fetch",
        async (url: string | URL | Request) => {
            urls.push(String(url));
            return new Response(JSON.stringify(responses.shift()));
        },
    );
    await assert.rejects(
        loadHistory(historyAccess(storage), { mode: "resume" }),
        /Sign in/,
    );
    assert.deepEqual(await db.get("accountStatuses", ["bilibili", "1"]), first);
    responses = [nav, nav, { code: 0, data: { list: [] } }, nav];
    const resumed = await loadHistory(historyAccess(storage), {
        mode: "resume",
    });
    assert.equal(new URL(urls[2]!).searchParams.get("max"), "5");
    assert.equal(resumed.accountStatus.historyCursor, null);
});

test("history fills a missing thumbnail without overwriting richer metadata or an existing cover", async (context) => {
    const { storage } = await setup(context);
    const saved = await saveVideoSnapshot(storage, snapshot());
    const source = page();
    source.records[0]!.thumbnailUrl = "https://i0.hdslb.com/history.jpg";
    const first = await applyPage(storage, "1", source, null, true, 2000);
    let [record] = await loadSavedItems(storage);
    assert.equal(
        record!.item.metadata.thumbnailUrl,
        source.records[0]!.thumbnailUrl,
    );
    assert.equal(record!.item.metadata.title, saved.item.metadata.title);
    assert.equal(
        record!.item.metadata.publishedAt,
        saved.item.metadata.publishedAt,
    );
    source.records[0]!.thumbnailUrl = "https://i0.hdslb.com/older.jpg";
    await applyPage(storage, "1", source, first, true, 3000);
    [record] = await loadSavedItems(storage);
    assert.equal(
        record!.item.metadata.thumbnailUrl,
        "https://i0.hdslb.com/history.jpg",
    );
});
