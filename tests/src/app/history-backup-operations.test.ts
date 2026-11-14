import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../src/storage/indexeddb/create.ts";
import { createStorage } from "../../../src/storage/indexeddb/transaction.ts";
import { importHistoryBackup } from "../../../src/app/history-backup-operations.ts";
import { parseHistoryBackup } from "../../../integrations/bilibili/history-backup.ts";
import { loadSavedItems, saveVideoSnapshot, setItemState } from "../../../src/app/item-operations.ts";
import { snapshot } from "../../integrations/bilibili/fixtures.ts";

const backup = parseHistoryBackup(JSON.stringify({
    formatVersion: 2, history: [], historyTombstones: [],
    historyEvents: [
        { business: "archive", bvid: "BVexample", cid: 101, title: "Old title", view_at: 100, progress: 50, duration: 60 },
        { business: "archive", bvid: "BVexample", cid: 202, title: "Old title", view_at: 90, progress: -1, duration: 120 },
        { business: "archive", bvid: "BVnew", cid: 303, title: "New video", view_at: 80, progress: 1, duration: 10, author_mid: 20, author_name: "New creator" },
    ],
}));

test("import preserves labels, newer playback, full metadata, and every account cursor; repeating is idempotent", async (context) => {
    const name = `qube-backup-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => { db.close(); await deleteDB(name); });
    const storage = createStorage(db);
    const saved = await saveVideoSnapshot(storage, snapshot());
    saved.status.parts["101"] = {
        latestPlayback: { viewedAt: 200000, positionSeconds: 5, durationSeconds: 60, completionReported: false },
        completedAt: null,
    };
    await storage.write((access) => access.saveItemRecord(saved));
    const identity = { integration: "bilibili", accountId: "1" };
    const account = { account: { ...identity, metadata: { name: "Known" } }, status: {
        ...identity, approvedAt: 1, revision: 7, historyCursor: { max: 100, viewAt: 50, business: "archive" },
        historyLatestViewedAt: 300000, historyPages: 9, historySeenCursors: ["saved"], historyStopReason: "",
        dynamicsHeadIds: ["saved"], followedFeedIds: ["bilibili:up:10"],
    } };
    await storage.write((access) => access.saveAccountRecord(account));
    for (const state of ["watched", "watch_later", "ignored"] as const) {
        await setItemState(storage, saved.item.id, state);
        await importHistoryBackup(storage, "1", backup);
        const imported = (await loadSavedItems(storage)).find((record) => record.item.id === saved.item.id)!;
        assert.equal(imported.status.state, state);
        assert.equal(imported.status.parts["101"]!.latestPlayback!.viewedAt, 200000);
        assert.equal(imported.status.parts["202"]!.reportedCompletedAt, 90000);
        assert.equal(imported.status.parts["202"]!.completedAt, null);
        assert.deepEqual(imported.item, saved.item);
        assert.deepEqual(await storage.read((access) => access.loadAccountRecord(identity)), account);
    }
    const before = await loadSavedItems(storage);
    await importHistoryBackup(storage, "1", backup);
    assert.deepEqual(await loadSavedItems(storage), before);
    assert.equal(before.length, 2);
    assert.equal((await storage.read((access) => access.loadFeedPreferences("bilibili:up:20")))?.followed, false);
});

test("confirmed new account and records commit together; a failure rolls everything back", async (context) => {
    const name = `qube-backup-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => { db.close(); await deleteDB(name); });
    const storage = createStorage(db);
    await assert.rejects(importHistoryBackup(storage, "", backup), /UID/);
    const failing = {
        ...storage,
        write: async <T>(operation: Parameters<typeof storage.write<T>>[0]): Promise<T> => storage.write((access) => operation({
            ...access,
            async saveItemRecord(record) {
                if (record.item.id.endsWith("BVnew")) throw new Error("Simulated failure");
                await access.saveItemRecord(record);
            },
        })),
    };
    await assert.rejects(importHistoryBackup(failing, "2", backup), /Simulated failure/);
    assert.equal(await db.count("items"), 0);
    assert.equal(await db.count("accounts"), 0);
    await importHistoryBackup(storage, "2", backup);
    assert.equal(await db.count("items"), 2);
    assert.equal(await db.count("accounts"), 1);
});
