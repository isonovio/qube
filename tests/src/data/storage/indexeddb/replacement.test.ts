import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";
import { emptyLibrary, applyCommittedUpdate } from "../../../../../src/data/library/collections.ts";
import type { CommittedUpdate } from "../../../../../src/data/library/changes.ts";
import { createLibraryState } from "../../../../../src/data/library/state.ts";
import { createLibrary } from "../../../../../src/data/library/library.ts";
import { createBackupQueue } from "../../../../../src/app/services/backup/queue.ts";
import { committedUpdateSchema } from "../../../../../src/app/services/storage/notification-schema.ts";
import { itemRecord } from "../../fixtures.ts";

async function fixture(context: TestContext) {
    const name = `qube-replace-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    const other = await openLibrary(name);
    context.after(async () => {
        db.close();
        other.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const remote = createStorage(other);
    await storage.write(async (access) => {
        await access.saveItemRecord(itemRecord("old"));
        await access.saveItemRecord(itemRecord("retained"));
        await access.saveCategory({ id: "old", name: "Old" });
        await access.saveFeed({
            identity: { integration: "example", id: "old" },
            metadata: { name: "Old", url: "", thumbnailUrl: null },
            status: { followed: true, categoryId: "old", priority: 2, metadataFetchedAt: null },
        });
        await access.saveAccountRecord({ identity: { integration: "example", id: "old" }, metadata: { name: "Old" }, status: {} });
    });
    return { db, storage, remote };
}

test("replacement commits every collection, revision, and generation atomically and publishes one isolated delta", async (context) => {
    const { storage, db } = await fixture(context);
    const before = await storage.snapshot();
    let observed = emptyLibrary();
    const state = createLibraryState(
        storage,
        (next) => {
            observed = next;
        },
        (error) => {
            throw error;
        },
    );
    context.after(state.dispose);
    await state.ready();
    const updates: CommittedUpdate[] = [];
    storage.subscribe((update) => {
        update.items.upserts.length = 0;
    });
    storage.subscribe((update) => updates.push(update));
    const records = { ...emptyLibrary(), items: [itemRecord("retained"), itemRecord("z-new")] };
    records.items[0]!.status.state = "watched";
    await storage.replace(records);
    const after = await storage.snapshot();
    assert.deepEqual(after, { ...records, revision: before.revision + 1 });
    assert.equal(await db.get("metadata", "generation"), 1);
    assert.equal(updates.length, 1);
    assert.equal(updates[0]!.replacement, true);
    assert.deepEqual(applyCommittedUpdate(before, updates[0]!), after);
    assert.deepEqual(observed, after);
    assert.equal(committedUpdateSchema.safeParse(updates[0]).success, true);
    records.items.length = 0;
    assert.equal((await storage.snapshot()).items.length, 2);
    const queue = createBackupQueue();
    queue.acknowledge(before.revision, "previous", queue.generation);
    const generation = queue.generation;
    queue.push(updates[0]!);
    queue.acknowledge(before.revision, "stale-inflight-backup", generation);
    assert.equal(queue.batch(after.revision, "previous"), null);
    assert.equal(queue.revision, null);
});

test("failed replacement rolls back clears, inserts and metadata, publishes nothing, and keeps sessions writable", async (context) => {
    const { storage, db, remote } = await fixture(context);
    const before = await storage.snapshot();
    let notifications = 0;
    storage.subscribe(() => notifications++);
    const invalid = itemRecord("new");
    invalid.identity.id = "";
    await assert.rejects(storage.replace({ ...emptyLibrary(), items: [itemRecord("valid"), invalid] }), /Invalid item identity/);
    assert.deepEqual(await storage.snapshot(), before);
    assert.equal(await db.get("metadata", "generation"), undefined);
    assert.equal(notifications, 0);
    await remote.write((access) => access.saveCategory({ id: "still-writable", name: "Writable" }));
});

test("stale jobs and other dashboards cannot write or restore after replacement even without a notification", async (context) => {
    const { storage, remote, db } = await fixture(context);
    let resolvedStorage = remote;
    const before = await remote.snapshot();
    const library = createLibrary(
        () => before,
        async () => {},
        async () => resolvedStorage,
    );
    await library.ready();
    await storage.replace(emptyLibrary());
    resolvedStorage = createStorage(db);
    let ran = false;
    await assert.rejects(
        library.update(async () => {
            ran = true;
        }),
        /Reload Qube/,
    );
    await assert.rejects(
        remote.write(async () => {
            ran = true;
        }),
        /Reload Qube/,
    );
    await assert.rejects(
        storage.write(async () => {
            ran = true;
        }),
        /Reload Qube/,
    );
    await assert.rejects(remote.replace(before), /Reload Qube/);
    assert.equal(ran, false);
    assert.deepEqual((await remote.snapshot()).items, []);
    await resolvedStorage.write((access) => access.saveCategory({ id: "fresh", name: "Fresh session" }));
    assert.equal((await storage.snapshot()).categories[0]?.id, "fresh");
});

test("concurrent restore attempts have one winner and preserve the winning complete snapshot", async (context) => {
    const { storage, remote } = await fixture(context);
    const a = { ...emptyLibrary(), items: [itemRecord("a")] };
    const b = { ...emptyLibrary(), items: [itemRecord("b")] };
    const results = await Promise.allSettled([storage.replace(a), remote.replace(b)]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(results.filter((result) => result.status === "rejected").length, 1);
    const after = await remote.snapshot();
    assert.equal(after.revision, 2);
    assert.equal(after.items.length, 1);
    assert.deepEqual(after.categories, []);
    assert.deepEqual(after.feeds, []);
    assert.deepEqual(after.accounts, []);
});
