import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { createSnapshotExport } from "../../../../../src/app/services/export/snapshot.ts";
import { decodeSnapshot } from "../../../../../src/data/snapshot/format/codec.ts";
import { snapshotRecords } from "../../../../../src/data/snapshot/library/capture.ts";
import { prepareRestore } from "../../../../../src/data/snapshot/library/prepare.ts";
import { filename } from "../../../../../src/data/snapshot/format/filename.ts";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";
import { itemRecord } from "../../../data/fixtures.ts";

test("standalone export captures all persisted records in a self-contained restore-compatible file without writes", async (context) => {
    const db = await openLibrary(`qube-export-${crypto.randomUUID()}`);
    context.after(async () => {
        db.close();
        await deleteDB(db.name);
    });
    const storage = createStorage(db);
    await storage.write(async (access) => {
        await access.saveItemRecord({ ...itemRecord(), extension: { retained: true } });
        await access.saveCategory({ id: "category", name: "Category" });
        await access.saveFeed({
            identity: { integration: "example", id: "feed" },
            metadata: { name: "Feed", url: "", thumbnailUrl: null },
            status: { followed: true, priority: 1, categoryId: "category", metadataFetchedAt: null },
        });
        await access.saveAccountRecord({ identity: { integration: "example", id: "account" }, metadata: { name: null }, status: { cursor: "saved" } });
    });
    const before = await storage.snapshot();
    let reads = 0;
    let commits = 0;
    storage.subscribe(() => commits++);
    const source = {
        async snapshot() {
            reads++;
            return storage.snapshot();
        },
    };
    const exported = await createSnapshotExport(source);
    const file = await decodeSnapshot(exported.data);
    assert.equal(reads, 1);
    assert.equal(commits, 0);
    assert.deepEqual(await storage.snapshot(), before);
    assert.deepEqual(file.payload.records, snapshotRecords(before));
    assert.equal(file.payload.kind, "snapshot");
    assert.equal(file.payload.sequence, 1);
    assert.equal(file.payload.previousChecksum, null);
    assert.equal(exported.filename, filename(file.payload));
    const prepared = prepareRestore(file, [{ integration: "example", validate() {} }]);
    assert.deepEqual(prepared.records.items, before.items);
    assert.deepEqual(prepared.records.accounts, before.accounts);
    const second = await decodeSnapshot((await createSnapshotExport(source)).data);
    assert.notEqual(second.payload.chainId, file.payload.chainId);
});

test("empty-library export is valid and storage failures propagate", async () => {
    const source = {
        async snapshot() {
            return { revision: 0, items: [], feeds: [], accounts: [], categories: [] };
        },
    };
    const file = await decodeSnapshot((await createSnapshotExport(source)).data);
    assert.deepEqual(file.payload.records, []);
    assert.equal(prepareRestore(file, []).preview.items, 0);
    await assert.rejects(
        createSnapshotExport({
            async snapshot() {
                throw new Error("Storage unavailable");
            },
        }),
        /Storage unavailable/,
    );
});
