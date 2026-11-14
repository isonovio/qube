import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB, openDB } from "idb";
import { openLibrary } from "../../../../src/storage/indexeddb/create.ts";

test("version four flags migrate once to exclusive states without losing extensions or other records", async () => {
    const name = `qube-migrate-${crypto.randomUUID()}`;
    const old = await openDB(name, 4, { upgrade(db) {
        db.createObjectStore("itemStatuses", { keyPath: "itemId" });
        db.createObjectStore("accountStatuses", { keyPath: "accountId" });
    } });
    const extra = { type: "bilibili_video", parts: { "123": { completedAt: 100 } }, knownPartIds: ["123"] };
    for (const [itemId, watched, ignored] of [["new", false, false], ["watched", true, false], ["ignored", false, true], ["both", true, true]] as const) {
        await old.put("itemStatuses", { itemId, watched, ignored, ...extra });
    }
    await old.put("accountStatuses", { accountId: "1", revision: 12, historyCursor: { max: 42 } });
    old.close();
    const db = await openLibrary(name);
    assert.equal(db.version, 5);
    for (const [itemId, state] of [["new", "unwatched"], ["watched", "watched"], ["ignored", "ignored"], ["both", "ignored"]]) {
        assert.deepEqual(await db.get("itemStatuses", itemId!), { itemId, state, ...extra });
    }
    assert.deepEqual(await db.getAll("accountStatuses"), [{ accountId: "1", revision: 12, historyCursor: { max: 42 } }]);
    await db.put("itemStatuses", { itemId: "new", state: "watch_later" });
    db.close();
    const reopened = await openLibrary(name);
    try { assert.equal((await reopened.get("itemStatuses", "new"))?.state, "watch_later"); }
    finally { reopened.close(); await deleteDB(name); }
});

test("invalid legacy status aborts the whole upgrade without partially converting records", async () => {
    const name = `qube-migrate-${crypto.randomUUID()}`;
    const old = await openDB(name, 4, { upgrade(db) { db.createObjectStore("itemStatuses", { keyPath: "itemId" }); } });
    await old.put("itemStatuses", { itemId: "a", watched: true, ignored: false });
    await old.put("itemStatuses", { itemId: "z", watched: "invalid", ignored: false });
    old.close();
    await assert.rejects(openLibrary(name), /Invalid legacy item status/);
    const unchanged = await openDB(name);
    try {
        assert.equal(unchanged.version, 4);
        assert.deepEqual(await unchanged.get("itemStatuses", "a"), { itemId: "a", watched: true, ignored: false });
    } finally { unchanged.close(); await deleteDB(name); }
});
