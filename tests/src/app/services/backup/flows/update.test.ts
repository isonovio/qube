import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../../src/data/storage/indexeddb/storage.ts";
import { createBackupQueue } from "../../../../../../src/app/services/backup/queue.ts";
import { updateBackup, type BackupUpdateAccess } from "../../../../../../src/app/services/backup/flows/update.ts";
import { decodeSnapshot } from "../../../../../../src/data/snapshot/format/codec.ts";
import { replayChain } from "../../../../../../src/data/snapshot/arithmetic/replay.ts";
import { type Checkpoint } from "../../../../../../src/app/services/backup/models/checkpoint.ts";
import { prepare } from "../../../../../../src/app/services/backup/planning/prepare.ts";
import { snapshotRecords } from "../../../../../../src/data/snapshot/library/capture.ts";

const chain = "11111111-1111-4111-8111-111111111111";
const today = new Date(2026, 10, 15, 12).getTime();

async function fixture(context: TestContext) {
    const name = `qube-backup-flow-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const queue = createBackupQueue();
    const unsubscribe = storage.subscribe(queue.push);
    const disk = new Map<string, Blob>();
    let checkpoint: Checkpoint | null = null;
    let snapshots = 0;
    const access: BackupUpdateAccess = {
        storage: {
            ...storage,
            async snapshot() {
                snapshots++;
                return storage.snapshot();
            },
        },
        queue,
        async files() {
            return {
                async read(name) {
                    const file = disk.get(name);
                    if (!file) throw new Error("Missing file");
                    return file;
                },
                async write(name, blob) {
                    disk.set(name, blob);
                },
                async names() {
                    return [...disk.keys()];
                },
                async remove(name) {
                    disk.delete(name);
                },
            };
        },
        async prepare(input) {
            return prepare(input);
        },
        async save(next) {
            checkpoint = next;
        },
    };
    return {
        access,
        storage,
        queue,
        disk,
        unsubscribe,
        get checkpoint() {
            return checkpoint;
        },
        get snapshots() {
            return snapshots;
        },
        run(now = today) {
            return updateBackup(access, checkpoint, chain, now);
        },
        async files() {
            return Promise.all([...disk.values()].map(decodeSnapshot));
        },
    };
}

test("commits produce increments without rereading the library and coalesce edits/deletions", async (context) => {
    const f = await fixture(context);
    await f.storage.write(async (access) => {
        await access.saveCategory({ id: "a", name: "A" });
        await access.saveCategory({ id: "b", name: "B" });
    });
    await f.run();
    await f.storage.write((access) => access.saveCategory({ id: "a", name: "Changed" }));
    await f.storage.write(async (access) => {
        await access.saveCategory({ id: "a", name: "Final" });
        await access.removeCategory("b");
    });
    await f.run();
    assert.equal(f.snapshots, 1);
    const files = await f.files();
    assert.equal(files[1]?.payload.kind, "increment");
    assert.equal(files[1]?.payload.records.length, 1);
    assert.equal(files[1]?.payload.deleted.length, 1);
    assert.deepEqual(replayChain(files), snapshotRecords(await f.storage.snapshot()));
    await f.storage.write((access) => access.saveCategory({ id: "a", name: "Final" }));
    await f.run();
    assert.equal(f.disk.size, 2);
    assert.deepEqual(f.queue.batch(await f.storage.revision(), f.checkpoint!.checksum), { records: [], deleted: [] });
});

test("failed file writes retain pending deltas for retry", async (context) => {
    const f = await fixture(context);
    await f.run();
    const original = f.checkpoint;
    await f.storage.write((access) => access.saveCategory({ id: "a", name: "A" }));
    const files = await f.access.files();
    await assert.rejects(
        updateBackup(
            {
                ...f.access,
                files: async () => ({
                    ...files,
                    async write() {
                        throw new Error("Disk offline");
                    },
                }),
            },
            original,
            chain,
            today,
        ),
        /Disk offline/,
    );
    assert.equal(f.checkpoint, original);
    assert.equal(f.queue.batch(await f.storage.revision(), original!.checksum)?.records.length, 1);
    await f.run();
    assert.equal(f.snapshots, 1);
    assert.deepEqual(replayChain(await f.files()), snapshotRecords(await f.storage.snapshot()));
});

test("commits during snapshot writing remain queued for the next increment", async (context) => {
    const f = await fixture(context);
    const files = await f.access.files();
    await updateBackup(
        {
            ...f.access,
            files: async () => ({
                ...files,
                async write(name, blob) {
                    await f.storage.write((access) => access.saveCategory({ id: "late", name: "Late" }));
                    await files.write(name, blob);
                },
            }),
        },
        null,
        chain,
        today,
    );
    await f.run();
    assert.equal(f.snapshots, 1);
    assert.equal((await f.files())[1]?.payload.kind, "increment");
    assert.deepEqual(replayChain(await f.files()), snapshotRecords(await f.storage.snapshot()));
});

test("restart, missed notifications, and the next day each recover through an independent snapshot", async (context) => {
    const f = await fixture(context);
    await f.run();
    f.queue.invalidate();
    await f.storage.write((access) => access.saveCategory({ id: "a", name: "A" }));
    await f.run();
    f.unsubscribe();
    await f.storage.write((access) => access.saveCategory({ id: "b", name: "B" }));
    await f.run();
    await f.run(new Date(2026, 10, 16, 12).getTime());
    assert.equal(f.snapshots, 4);
    for (const file of await f.files()) {
        assert.equal(file.payload.kind, "snapshot");
        assert.equal(file.payload.previousChecksum, null);
    }
    assert.deepEqual(replayChain([(await f.files()).at(-1)!]), snapshotRecords(await f.storage.snapshot()));
});

test("invalidation during an increment write cannot acknowledge a broken notification baseline", async (context) => {
    const f = await fixture(context);
    await f.run();
    await f.storage.write((access) => access.saveCategory({ id: "a", name: "A" }));
    const files = await f.access.files();
    await updateBackup(
        {
            ...f.access,
            async files() {
                f.queue.invalidate();
                return files;
            },
        },
        f.checkpoint,
        chain,
        today,
    );
    assert.equal(f.queue.batch(await f.storage.revision(), f.checkpoint!.checksum), null);
    await f.run();
    assert.equal(f.snapshots, 2);
    assert.equal((await f.files()).at(-1)?.payload.kind, "snapshot");
});

test("dashboards adopt a checkpoint advanced elsewhere without repeatedly creating snapshots", async (context) => {
    const f = await fixture(context);
    await f.run();
    const external = createBackupQueue();
    await updateBackup({ ...f.access, queue: external }, f.checkpoint, chain, today);
    await f.storage.write((access) => access.saveCategory({ id: "a", name: "A" }));
    await f.run();
    assert.equal(f.snapshots, 2);
    assert.deepEqual(replayChain((await f.files()).slice(1)), snapshotRecords(await f.storage.snapshot()));
    await updateBackup({ ...f.access, queue: external }, f.checkpoint, chain, today);
    await f.run();
    assert.equal(f.snapshots, 2);
    assert.equal(f.disk.size, 3);
});

test("invalid previous backups stop the flow before capture or planning", async (context) => {
    const f = await fixture(context);
    await f.run();
    const previous = f.checkpoint;
    f.queue.invalidate();
    f.disk.set(previous!.filename, new Blob(["corrupt"]));
    let planned = false;
    await assert.rejects(
        updateBackup(
            {
                ...f.access,
                async prepare(input) {
                    planned = true;
                    return prepare(input);
                },
            },
            previous,
            chain,
            today,
        ),
    );
    assert.equal(planned, false);
    assert.equal(f.snapshots, 1);
    assert.equal(f.checkpoint, previous);
    assert.equal(f.queue.revision, null);
});

for (const failure of ["prepare", "save"] as const) {
    test(`${failure} failure leaves deltas pending until a verified backup is checkpointed`, async (context) => {
        const f = await fixture(context);
        await f.run();
        const previous = f.checkpoint;
        await f.storage.write((access) => access.saveCategory({ id: "a", name: "A" }));
        await assert.rejects(
            updateBackup(
                {
                    ...f.access,
                    [failure]: async () => {
                        throw new Error("Injected failure");
                    },
                },
                previous,
                chain,
                today,
            ),
            /Injected failure/,
        );
        assert.equal(f.checkpoint, previous);
        assert.equal(f.queue.batch(await f.storage.revision(), previous!.checksum)?.records.length, 1);
        await f.run();
        assert.deepEqual(replayChain(await f.files()), snapshotRecords(await f.storage.snapshot()));
        assert.deepEqual(f.queue.batch(await f.storage.revision(), f.checkpoint!.checksum), { records: [], deleted: [] });
    });
}
