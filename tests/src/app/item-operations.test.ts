import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { createStorage } from "../../../src/storage/indexeddb/transaction.ts";
import { openLibrary } from "../../../src/storage/indexeddb/create.ts";
import { saveItem, setItemFlags } from "../../../src/app/item-operations.ts";
import { saveVideoSnapshot } from "../../../src/app/item-operations.ts";
import { snapshot } from "../../integrations/bilibili/fixtures.ts";

test("metadata reconciliation preserves edits and status extensions, then reopens only for new parts", async (context) => {
    const name = `qube-app-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => { db.close(); await deleteDB(name); });
    const initial = await saveVideoSnapshot(createStorage(db), snapshot());
    initial.status.parts["101"] = {
        latestPlayback: { positionSeconds: 12, durationSeconds: 60, viewedAt: 1500, completionReported: false }, completedAt: null,
    };
    await db.put("itemStatuses", initial.status);
    await setItemFlags(createStorage(db), initial.item.id, { watched: true, ignored: true });
    const renamed = snapshot(2000);
    renamed.metadata.title = "Updated";
    const refreshed = await saveVideoSnapshot(createStorage(db), renamed);
    assert.equal(refreshed.status.watched, true);
    assert.equal(refreshed.status.ignored, true);
    assert.deepEqual(refreshed.status.parts, initial.status.parts);
    assert.equal(refreshed.item.metadata.title, "Updated");
    const stale = await saveVideoSnapshot(createStorage(db), snapshot(500));
    assert.equal(stale.item.metadata.title, "Updated");
    assert.equal(stale.status.watched, true);
    const added = snapshot(3000);
    added.parts.push({ identifier: "303", position: 3, title: "Added", durationSeconds: 30 });
    const reopened = await saveVideoSnapshot(createStorage(db), added);
    assert.equal(reopened.status.watched, false);
    assert.equal(reopened.status.ignored, true);
    assert.deepEqual((await createStorage(db).read((access) => access.loadItemRecords()))[0], reopened);
});

test("a delayed fetch reconciles against a newer user edit inside the transaction", async (context) => {
    const name = `qube-app-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => { db.close(); await deleteDB(name); });
    const saved = await saveVideoSnapshot(createStorage(db), snapshot());
    await Promise.all([
        setItemFlags(createStorage(db), saved.item.id, { watched: true }),
        saveVideoSnapshot(createStorage(db), snapshot(2000)),
        setItemFlags(createStorage(db), saved.item.id, { ignored: true }),
    ]);
    const status = await db.get("itemStatuses", saved.item.id);
    assert.equal(status?.watched, true);
    assert.equal(status?.ignored, true);
});

test("partial and complete creator snapshots reconcile links without deleting feed preferences", async (context) => {
    const name = `qube-app-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => { db.close(); await deleteDB(name); });
    const saved = await saveVideoSnapshot(createStorage(db), snapshot());
    const next = snapshot(2000);
    next.creators = [];
    next.creatorsComplete = false;
    await saveVideoSnapshot(createStorage(db), next);
    assert.equal(await db.count("itemFeeds"), 1);
    next.fetchedAt = 3000;
    next.creatorsComplete = true;
    next.creators = [{ id: "bilibili:up:20", type: "bilibili_up", mid: "20", metadata: { name: "Other", url: "https://space.bilibili.com/20", thumbnailUrl: null } }];
    await saveVideoSnapshot(createStorage(db), next);
    assert.deepEqual(await db.getAll("itemFeeds"), [{ itemId: saved.item.id, feedId: "bilibili:up:20" }]);
    assert.equal(await db.count("feeds"), 2);
    assert.equal(await db.count("feedUserStates"), 2);
});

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


test("records retain flavor fields after closing and reopening the database", async (context) => {
    const db = await database(context);
    const expected = update();
    await saveItem(createStorage(db), expected.item.id, () => expected);
    const name = db.name;
    db.close();
    const reopened = await openLibrary(name);
    context.after(() => reopened.close());
    assert.deepEqual(await createStorage(reopened).read((access) => access.loadItemRecords()), [{ item: expected.item, status: expected.status }]);
    assert.deepEqual((await reopened.get("feeds", expected.feeds[0]!.id))?.data, expected.feeds[0]);
    assert.equal(await reopened.countFromIndex("items", "publishedAt", 100), 1);
});

test("failure after writes rolls back every store, including previous relationships", async (context) => {
    const db = await database(context);
    const first = update();
    await saveItem(createStorage(db), first.item.id, () => first);
    const stores = ["items", "itemStatuses", "feeds", "feedUserStates", "itemFeeds"] as const;
    const before = await Promise.all(stores.map((store) => db.getAll(store)));
    await assert.rejects(saveItem(createStorage(db), first.item.id, () => ({
        ...first, fetchedAt: 400, status: { ...first.status, watched: true },
        feeds: [{ id: "new-feed" }, { id: "" }],
    })), /Invalid feed identity/);
    assert.deepEqual(await Promise.all(stores.map((store) => db.getAll(store))), before);
});

test("concurrent local edits merge against current stored status", async (context) => {
    const db = await database(context);
    const first = update();
    await saveItem(createStorage(db), first.item.id, () => first);
    const secondConnection = await openLibrary(db.name);
    context.after(() => secondConnection.close());
    await Promise.all([
        setItemFlags(createStorage(db), first.item.id, { watched: true }),
        setItemFlags(createStorage(secondConnection), first.item.id, { ignored: false }),
    ]);
    assert.deepEqual(await db.get("itemStatuses", first.item.id), { ...first.status, watched: true, ignored: false });
    await assert.rejects(setItemFlags(createStorage(db), "missing", { watched: true }), /not saved/);
});
