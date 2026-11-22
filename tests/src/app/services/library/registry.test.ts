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
                    parts: () => [{ duration: saved.metadata.milliseconds / 1000, position: 1 }],
                },
                status: { state: saved.status.state, parts: () => [{ position: saved.status.elapsed }] },
                feeds: [],
                sortTime: null,
                duration: () => saved.metadata.milliseconds / 1000,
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
        assert.equal(view!.duration(), 90);
        assert.equal(view!.status.parts()[0]!.position, 30);
        assert.equal("summary" in view!, false);
        await setItemState(storage, itemKey(source.identity), "watched");
        assert.deepEqual(await storage.read((access) => access.loadItemRecord(itemKey(source.identity))), { ...source, status: { ...source.status, state: "watched" } });
        const [updated] = (await storage.snapshot()).items.map((record) => registry.projectItem(record));
        assert.equal(updated!.status.state, "watched");
        assert.equal(updated!.status.parts()[0]!.position, 30);
    } finally {
        db.close();
        await deleteDB(name);
    }
});
