import { itemRecord } from "../../fixtures.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";

test("a failed composition rolls back edited categories and newly written records", async (context) => {
    const name = `qube-transaction-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    await storage.write((access) => access.saveCategory({ id: "category", name: "Original" }));
    await assert.rejects(
        storage.write(async (access) => {
            await access.saveCategory({ id: "category", name: "Replacement" });
            await access.saveItemRecord(itemRecord());
            throw new Error("Composition failed");
        }),
        /Composition failed/,
    );
    assert.deepEqual(await db.getAll("categories"), [{ id: "category", name: "Original" }]);
    assert.deepEqual(await storage.read((access) => access.loadItemRecords()), []);
});

test("committed deltas contain final values, are isolated between listeners, and are absent on rollback", async (context) => {
    const name = `qube-commit-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const events: import("../../../../../src/data/library/changes.ts").CommittedUpdate[] = [];
    const observedErrors: unknown[] = [];
    context.mock.method(console, "error", (...args: unknown[]) => observedErrors.push(args));
    storage.subscribe((update) => {
        update.categories.upserts.length = 0;
        throw new Error("Subscriber failed");
    });
    storage.subscribe((update) => events.push(update));
    await storage.write(async (access) => {
        const category = { id: "a", name: "Initial" };
        const saving = access.saveCategory(category);
        category.name = "Not persisted";
        await saving;
        await access.saveCategory({ id: "b", name: "Removed" });
        await access.removeCategory("b");
        await access.saveCategory({ id: "c", name: "Old name" });
        await access.saveCategory({ id: "c", name: "New name" });
    });
    assert.equal(observedErrors.length, 1);
    assert.deepEqual(events[0]?.categories, {
        upserts: [
            { id: "a", name: "Initial" },
            { id: "c", name: "New name" },
        ],
        deleted: ["b"],
    });
    const snapshot = await storage.snapshot();
    assert.equal(snapshot.revision, 1);
    assert.deepEqual(snapshot.categories, events[0]?.categories.upserts);
    await assert.rejects(
        storage.write(async (access) => {
            await access.removeCategory("a");
            throw new Error("Abort");
        }),
    );
    assert.equal(events.length, 1);
    assert.equal(await storage.revision(), 1);
    assert.deepEqual(await storage.snapshot(), snapshot);
});

test("connections serialize revisions with their records and snapshots observe both atomically", async (context) => {
    const name = `qube-connections-${crypto.randomUUID()}`;
    const first = await openLibrary(name);
    const second = await openLibrary(name);
    context.after(async () => {
        first.close();
        second.close();
        await deleteDB(name);
    });
    const a = createStorage(first);
    const b = createStorage(second);
    const revisions: number[] = [];
    a.subscribe((update) => revisions.push(update.revision));
    b.subscribe((update) => revisions.push(update.revision));
    await Promise.all([a.write((access) => access.saveCategory({ id: "a", name: "A" })), b.write((access) => access.saveCategory({ id: "b", name: "B" }))]);
    assert.deepEqual(revisions.toSorted(), [1, 2]);
    assert.equal((await a.snapshot()).revision, 2);
    assert.equal((await b.snapshot()).categories.length, 2);
});
