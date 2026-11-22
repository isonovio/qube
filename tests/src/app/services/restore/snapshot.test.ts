import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";
import { createSnapshotExport } from "../../../../../src/app/services/export/snapshot.ts";
import { prepareSnapshotRestore } from "../../../../../src/app/services/restore/snapshot.ts";
import { itemRecord } from "../../../data/fixtures.ts";

test("exported file previews without writes and replaces only on restore, preserving the captured source", async (context) => {
    const db = await openLibrary(`restore-file-${crypto.randomUUID()}`);
    context.after(async () => {
        db.close();
        await deleteDB(db.name);
    });
    const storage = createStorage(db);
    await storage.write((access) => access.saveItemRecord(itemRecord("saved")));
    const exported = await createSnapshotExport(storage);
    await storage.write((access) => access.saveItemRecord(itemRecord("newer")));
    const before = await storage.snapshot();
    const candidate = await prepareSnapshotRestore(exported.data, storage, [{ integration: "example", validate() {} }]);
    assert.equal(candidate.preview.items, 1);
    assert.deepEqual(await storage.snapshot(), before);
    candidate.preview.items = 500;
    await candidate.restore();
    assert.deepEqual((await storage.snapshot()).items, [itemRecord("saved")]);
    assert.equal(await storage.revision(), before.revision + 1);
    await assert.rejects(candidate.restore(), /Reload Qube/);
});

test("invalid files never reach the replacement access", async () => {
    let writes = 0;
    const storage = {
        async replace() {
            writes++;
        },
    };
    await assert.rejects(prepareSnapshotRestore(new Blob(["not a snapshot"]), storage, []));
    assert.equal(writes, 0);
});
