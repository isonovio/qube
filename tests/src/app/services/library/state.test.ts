import assert from "node:assert/strict";
import { test } from "node:test";

import type { LibraryProvider } from "#src/app/contracts/integration.ts";
import { createJobs } from "#src/app/services/jobs/state.svelte.ts";
import { createLibraryRegistry } from "#src/app/services/library/registry.ts";
import { createLibraryService } from "#src/app/services/library/state.svelte.ts";
import type { Storage } from "#src/data/library/access.ts";
import type { CommittedUpdate } from "#src/data/library/changes.ts";
import { applyCommittedUpdate, emptyLibrary } from "#src/data/library/collections.ts";
import { itemKey } from "#src/data/models/item.ts";
import { itemRecord } from "#tests/src/data/fixtures.ts";

const provider: LibraryProvider = {
    id: "example",
    projectItem: (record) => ({
        identity: record.identity,
        metadata: { title: record.identity.id, url: "", thumbnailUrl: null, publishedAt: null },
        status: { state: record.status.state },
        feeds: [],
        sortTime: null,
        playback: { segments: [], watched: null, total: null },
    }),
    feedLoadState: () => "unsupported",
};

// An in-memory store whose reads can be made to fail and whose commits are delivered by hand.
function setup() {
    let collections = emptyLibrary();
    let notify: (update: CommittedUpdate | null) => void = () => {};
    const world = {
        readError: null as Error | null,
        reads: 0,
        commit(id: string): void {
            const none = { upserts: [], deleted: [] };
            const update: CommittedUpdate = {
                revision: collections.revision + 1,
                items: { upserts: [itemRecord(id)], deleted: [] },
                feeds: none,
                accounts: none,
                categories: none,
            };
            collections = applyCommittedUpdate(collections, update);
            notify(update);
        },
    };
    const storage = {
        async snapshot() {
            world.reads++;
            if (world.readError) throw world.readError;
            return collections;
        },
    } as unknown as Storage;
    const connection = {
        storage: async () => storage,
        subscribe(listener: (update: CommittedUpdate | null) => void) {
            notify = listener;
            return () => void (notify = () => {});
        },
    };
    return { world, library: createLibraryService(createLibraryRegistry([provider]), connection, createJobs()) };
}

test("the library loads once, then follows commits without rereading and keeps unchanged projections", async () => {
    const { world, library } = setup();
    assert.deepEqual(library.status, { phase: "loading" });
    world.commit("a");
    await library.refresh();
    assert.deepEqual(library.status, { phase: "ready" });
    assert.deepEqual(
        library.items.map((item) => item.metadata.title),
        ["a"],
    );
    const first = library.items[0];
    world.commit("b");
    assert.equal(library.items.length, 2);
    assert.equal(library.items[0], first);
    assert.equal(world.reads, 1);
    assert.equal(library.data.item(itemKey({ integration: "example", id: "b" }))?.identity.id, "b");
    library.dispose();
});

test("a failed load is reported, and the next successful refresh or background reload clears it", async () => {
    const { world, library } = setup();
    world.readError = new Error("Database is unavailable");
    await assert.rejects(library.refresh(), /unavailable/);
    assert.deepEqual(library.status, { phase: "failed", message: "Database is unavailable" });
    world.readError = null;
    await library.refresh();
    assert.deepEqual(library.status, { phase: "ready" });

    world.readError = new Error("Read failed");
    world.commit("a");
    world.commit("c");
    await library.refresh().catch(() => {});
    assert.equal(library.status.phase, "failed");
    world.readError = null;
    await library.refresh();
    assert.deepEqual(library.status, { phase: "ready" });
    assert.equal(library.items.length, 2);
    library.dispose();
});
