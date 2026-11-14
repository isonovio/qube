import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB, openDB } from "idb";
import { openLibrary } from "../../../../src/storage/indexeddb/create.ts";

test("version five category lists become one assignment and preserve catalog names and integration fields", async () => {
    const name = `qube-category-upgrade-${crypto.randomUUID()}`;
    const old = await openDB(name, 5, { upgrade(db) { db.createObjectStore("feedUserStates", { keyPath: "feedId" }); } });
    await old.put("feedUserStates", { feedId: "1", categories: [" Coding ", "Music"], priority: 3, followed: true, videoCursor: { nextPage: 5 } });
    await old.put("feedUserStates", { feedId: "2", categories: ["coding"], priority: null, followed: false });
    await old.put("feedUserStates", { feedId: "3", categories: [], priority: null, followed: true });
    old.close();
    const db = await openLibrary(name);
    try {
        assert.equal(db.version, 6);
        const categories = await db.getAll("categories");
        assert.deepEqual(categories.map((category) => category.name).sort(), ["Coding", "Music"]);
        const coding = categories.find((category) => category.name === "Coding")!;
        assert.deepEqual(await db.get("feedUserStates", "1"), { feedId: "1", categoryId: coding.id, priority: 3, followed: true, videoCursor: { nextPage: 5 } });
        assert.equal((await db.get("feedUserStates", "2"))?.categoryId, coding.id);
        assert.equal((await db.get("feedUserStates", "3"))?.categoryId, null);
    } finally { db.close(); await deleteDB(name); }
});

test("malformed legacy categories roll back the upgrade including its new store", async () => {
    const name = `qube-category-upgrade-${crypto.randomUUID()}`;
    const old = await openDB(name, 5, { upgrade(db) { db.createObjectStore("feedUserStates", { keyPath: "feedId" }); } });
    await old.put("feedUserStates", { feedId: "1", categories: ["Coding"] });
    await old.put("feedUserStates", { feedId: "2", categories: "bad" });
    old.close();
    await assert.rejects(openLibrary(name), /Invalid saved feed categories/);
    const unchanged = await openDB(name);
    try {
        assert.equal(unchanged.version, 5);
        assert.equal(unchanged.objectStoreNames.contains("categories"), false);
        assert.deepEqual(await unchanged.get("feedUserStates", "1"), { feedId: "1", categories: ["Coding"] });
    } finally { unchanged.close(); await deleteDB(name); }
});
