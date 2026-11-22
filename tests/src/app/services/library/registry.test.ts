import { testWriter } from "../../../data/library/fixtures.ts";
import type { LibraryProvider } from "../../../../../src/app/contracts/library-provider.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";
import { createLibraryRegistry } from "../../../../../src/app/services/library/registry.ts";
import { setItemState } from "../../../../../src/data/library/updates/item.ts";
import { itemKey } from "../../../../../src/data/models/item.ts";
import { itemById } from "../../../../../src/data/library/queries/items.ts";

test("an integration can compute the common contract from a different stored shape without persisting the projection", async () => {
    const name = `item-view-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    const storage = createStorage(db);
    const source = {
        identity: { integration: "example", id: "one" },
        metadata: { heading: "Example", milliseconds: 90000 },
        status: { state: "unwatched" as const, elapsed: 30, privateEvidence: { keep: true } },
    };
    const provider: LibraryProvider = {
        id: "example",
        projectItem(record) {
            const saved = record as typeof source;
            return {
                identity: saved.identity,
                metadata: {
                    title: saved.metadata.heading,
                    url: "https://example.com",
                    thumbnailUrl: null,
                    publishedAt: null,
                },
                status: { state: saved.status.state },
                feeds: [],
                sortTime: null,
                playback: {
                    segments: [
                        {
                            id: "part",
                            position: 1,
                            total: saved.metadata.milliseconds / 1000,
                            watched: saved.status.elapsed,
                            fraction: saved.status.elapsed / (saved.metadata.milliseconds / 1000),
                        },
                    ],
                    watched: saved.status.elapsed,
                    total: saved.metadata.milliseconds / 1000,
                },
            };
        },
        feedLoadState() {
            throw new Error("No feeds");
        },
    };
    try {
        await storage.write((access) => access.saveItemRecord(source));
        const registry = createLibraryRegistry([provider]);
        const [view] = (await storage.snapshot()).items.map((record) => registry.projectItem(record));
        assert.equal(view!.playback.total, 90);
        assert.equal(view!.playback.segments[0]!.watched, 30);
        assert.equal("summary" in view!, false);
        await setItemState(testWriter(storage), itemKey(source.identity), "watched");
        assert.deepEqual(itemById(await storage.snapshot(), itemKey(source.identity)), { ...source, status: { ...source.status, state: "watched" } });
        const [updated] = (await storage.snapshot()).items.map((record) => registry.projectItem(record));
        assert.equal(updated!.status.state, "watched");
        assert.equal(updated!.playback.segments[0]!.watched, 30);
    } finally {
        db.close();
        await deleteDB(name);
    }
});
