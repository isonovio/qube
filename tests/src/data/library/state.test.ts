import "fake-indexeddb/auto";

import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import { deleteDB } from "idb";

import type { CommittedUpdate } from "#src/data/library/changes.ts";
import { emptyLibrary, type LibraryCollections } from "#src/data/library/collections.ts";
import { createLibraryState } from "#src/data/library/state.ts";
import { openLibrary } from "#src/data/storage/indexeddb/open.ts";
import { createStorage } from "#src/data/storage/indexeddb/storage.ts";
import { itemRecord } from "#tests/src/data/fixtures.ts";

async function fixture(context: TestContext) {
    const name = `qube-library-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    return createStorage(db);
}

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => {
        resolve = done;
    });
    return { promise, resolve };
}

test("a commit arriving during the initial snapshot is applied once without another storage read", async (context) => {
    const storage = await fixture(context);
    const captured = deferred<void>();
    const release = deferred<void>();
    let reads = 0;
    let state = emptyLibrary();
    const library = createLibraryState(
        {
            ...storage,
            async snapshot() {
                reads++;
                const snapshot = await storage.snapshot();
                captured.resolve();
                await release.promise;
                return snapshot;
            },
        },
        {
            changed(next) {
                state = next;
            },
            failed(error) {
                throw error;
            },
        },
    );
    context.after(library.dispose);
    const loading = library.refresh();
    await captured.promise;
    await storage.write((access) => access.saveItemRecord(itemRecord()));
    release.resolve();
    await loading;
    assert.equal(reads, 1);
    assert.equal(state.revision, 1);
    assert.equal(state.items.length, 1);
    const item = state.items[0];
    await storage.write((access) => access.saveCategory({ id: "category", name: "Category" }));
    assert.equal(reads, 1);
    assert.equal(state.revision, 2);
    assert.equal(state.items[0], item);
    assert.deepEqual(state.categories, [{ id: "category", name: "Category" }]);
});

test("updates already included in a snapshot and delayed notifications never regress the library", async (context) => {
    const storage = await fixture(context);
    const updates: CommittedUpdate[] = [];
    storage.subscribe((update) => updates.push(update));
    await storage.write((access) => access.saveItemRecord(itemRecord()));
    let notify!: (update: CommittedUpdate | null) => void;
    let state = emptyLibrary();
    const library = createLibraryState(
        storage,
        {
            changed(next) {
                state = next;
            },
            failed(error) {
                throw error;
            },
        },
        {
            subscribe(listener) {
                notify = listener;
                return () => {};
            },
        },
    );
    context.after(library.dispose);
    await library.refresh();
    notify(updates[0]!);
    assert.equal(state.items.length, 1);
    assert.equal(state.revision, 1);
});

test("a missing cross-tab commit recovers a snapshot, including changes with no delivered notification", async (context) => {
    const storage = await fixture(context);
    const updates: CommittedUpdate[] = [];
    storage.subscribe((update) => updates.push(update));
    let notify!: (update: CommittedUpdate | null) => void;
    let state = emptyLibrary();
    const library = createLibraryState(
        storage,
        {
            changed(next) {
                state = next;
            },
            failed(error) {
                throw error;
            },
        },
        {
            subscribe(listener) {
                notify = listener;
                return () => {};
            },
        },
    );
    context.after(library.dispose);
    await library.refresh();
    await storage.write((access) => access.saveCategory({ id: "a", name: "A" }));
    await storage.write((access) => access.saveCategory({ id: "b", name: "B" }));
    notify(updates[1]!);
    await library.refresh();
    assert.equal(state.revision, 2);
    assert.equal(state.categories.length, 2);
    await storage.write((access) => access.removeCategory("a"));
    notify(null);
    await library.refresh();
    assert.equal(state.revision, 3);
    assert.deepEqual(state.categories, [{ id: "b", name: "B" }]);
});

test("disposing during a snapshot prevents late state changes", async (context) => {
    const storage = await fixture(context);
    const snapshot = deferred<LibraryCollections>();
    let changes = 0;
    const library = createLibraryState(
        { ...storage, snapshot: () => snapshot.promise },
        {
            changed() {
                changes++;
            },
            failed(error) {
                throw error;
            },
        },
    );
    const loading = library.refresh();
    library.dispose();
    snapshot.resolve(emptyLibrary());
    await loading;
    assert.equal(changes, 0);
});
