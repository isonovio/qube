import type { BackupFiles } from "../../../../../src/data/storage/backup/access.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    writeBackup,
    removeOldBackups,
} from "../../../../../src/app/services/backup/engine.ts";
import {
    checksum,
    decodeBackup,
    encodeBackup,
    filename,
    prepareBackup,
    recordKey,
    replayBackups,
    type BackupRecord,
    type Checkpoint,
} from "../../../../../src/data/backup/format.ts";

const chain = "11111111-1111-4111-8111-111111111111";
const today = new Date(2026, 10, 14, 12).getTime();
const tomorrow = new Date(2026, 10, 15, 12).getTime();
const item: BackupRecord = {
    collection: "items",
    id: "video",
    value: { id: "video", title: "视频", parts: [{ cid: 1 }] },
};
const state: BackupRecord = {
    collection: "itemStatuses",
    id: "video",
    value: { itemId: "video", state: "unwatched" },
};

function fixture() {
    const disk = new Map<string, Blob>();
    let records = [item, state];
    let saved: Checkpoint | null = null;
    const files: BackupFiles = {
        async read(name) {
            const value = disk.get(name);
            if (!value) throw new Error("File missing");
            return value;
        },
        async write(name, value) {
            disk.set(name, value);
        },
        async names() {
            return [...disk.keys()];
        },
        async remove(name) {
            disk.delete(name);
        },
    };
    return {
        disk,
        files,
        get saved() {
            return saved;
        },
        set records(next: BackupRecord[]) {
            records = next;
        },
        access: {
            files,
            capture: async () => structuredClone(records),
            save: async (next: Checkpoint) => {
                saved = next;
            },
        },
    };
}

test("snapshot and changed/deleted records replay exactly, with no unchanged records in increments", async () => {
    const f = fixture();
    const first = (await writeBackup(f.access, null, chain, today))!;
    const snapshot = await decodeBackup(await f.files.read(first.filename));
    const watched = {
        ...state,
        value: { itemId: "video", state: "watched", custom: { progress: 42 } },
    };
    f.records = [item, watched];
    const second = (await writeBackup(f.access, first, chain, today + 1000))!;
    const increment = await decodeBackup(await f.files.read(second.filename));
    assert.deepEqual(increment.payload.records, [watched]);
    assert.deepEqual(replayBackups([snapshot, increment]), [item, watched]);
    assert.equal(
        await writeBackup(f.access, second, chain, today + 2000),
        second,
    );
    assert.equal(f.disk.size, 2);
    f.records = [watched];
    const third = (await writeBackup(f.access, second, chain, today + 3000))!;
    const deletion = await decodeBackup(await f.files.read(third.filename));
    assert.deepEqual(deletion.payload.deleted, [recordKey(item)]);
    assert.deepEqual(replayBackups([snapshot, increment, deletion]), [watched]);
});

test("daily snapshot is independent and cleanup keeps it, later increments, and unrelated files", async () => {
    const f = fixture();
    const first = (await writeBackup(f.access, null, chain, today))!;
    const daily = (await writeBackup(f.access, first, chain, tomorrow))!;
    const watched = { ...state, value: { itemId: "video", state: "watched" } };
    f.records = [item, watched];
    const latest = (await writeBackup(
        f.access,
        daily,
        chain,
        tomorrow + 1000,
    ))!;
    const standalone = await decodeBackup(await f.files.read(daily.filename));
    assert.equal(standalone.payload.kind, "snapshot");
    assert.equal(standalone.payload.previousChecksum, null);
    assert.deepEqual(replayBackups([standalone]), [item, state]);
    f.disk.set("notes.txt", new Blob(["Leave alone"]));
    const otherChain = prepareBackup(
        [item],
        null,
        "22222222-2222-4222-8222-222222222222",
        today,
    )!;
    f.disk.set(
        otherChain.checkpoint.filename,
        await encodeBackup(otherChain.file),
    );
    assert.equal(await removeOldBackups(f.files, latest), 1);
    assert.deepEqual(
        new Set(f.disk.keys()),
        new Set([
            daily.filename,
            latest.filename,
            "notes.txt",
            otherChain.checkpoint.filename,
        ]),
    );
    assert.equal(await removeOldBackups(f.files, latest), 0);
});

test("interrupted file writes do not advance the baseline and retry includes outstanding changes", async () => {
    const f = fixture();
    const first = (await writeBackup(f.access, null, chain, today))!;
    f.records = [item, { ...state, value: { state: "watched" } }];
    const failing = {
        ...f.access,
        files: {
            ...f.files,
            async write(name: string) {
                f.disk.set(name, new Blob(["partial"]));
                throw new Error("Disk unavailable");
            },
        },
    };
    await assert.rejects(
        writeBackup(failing, first, chain, today + 1000),
        /Disk unavailable/,
    );
    assert.equal(f.saved, first);
    const retried = (await writeBackup(f.access, first, chain, today + 2000))!;
    assert.equal(retried.sequence, 2);
    assert.equal(f.disk.size, 2);
    const contents = await decodeBackup(await f.files.read(retried.filename));
    assert.deepEqual(contents.payload.records[0]?.value, { state: "watched" });
});

test("a crash after file close but before checkpoint save can be retried across midnight", async () => {
    const f = fixture();
    const first = (await writeBackup(f.access, null, chain, today))!;
    f.records = [item];
    await assert.rejects(
        writeBackup(
            {
                ...f.access,
                async save() {
                    throw new Error("Checkpoint failed");
                },
            },
            first,
            chain,
            today + 1000,
        ),
    );
    assert.equal(f.saved, first);
    const retried = (await writeBackup(f.access, first, chain, tomorrow))!;
    assert.equal(retried.sequence, 2);
    assert.equal(f.disk.size, 2);
    assert.equal(
        (await decodeBackup(await f.files.read(retried.filename))).payload.kind,
        "snapshot",
    );
    assert.equal(await removeOldBackups(f.files, retried), 1);
});

test("writes racing with capture are recovered in the following increment", async () => {
    const f = fixture();
    const next = { ...state, value: { state: "ignored" } };
    const captured = {
        ...f.access,
        async capture() {
            const records = await f.access.capture();
            f.records = [item, next];
            return records;
        },
    };
    const first = (await writeBackup(captured, null, chain, today))!;
    const second = (await writeBackup(f.access, first, chain, today + 1))!;
    assert.deepEqual(
        replayBackups([
            await decodeBackup(await f.files.read(first.filename)),
            await decodeBackup(await f.files.read(second.filename)),
        ]),
        [item, next],
    );
});

test("corrupt or missing retained files block cleanup without deleting any older backups", async () => {
    const f = fixture();
    const first = (await writeBackup(f.access, null, chain, today))!;
    const daily = (await writeBackup(f.access, first, chain, tomorrow))!;
    f.records = [item];
    const latest = (await writeBackup(f.access, daily, chain, tomorrow + 1))!;
    f.disk.delete(daily.filename);
    await assert.rejects(removeOldBackups(f.files, latest));
    assert.equal(f.disk.has(first.filename), true);
    f.disk.set(latest.filename, new Blob(["broken"]));
    await assert.rejects(writeBackup(f.access, latest, chain, tomorrow + 2));
    assert.equal(f.saved, latest);
});

test("read-back verification rejects corrupted output before saving a checkpoint", async () => {
    const f = fixture();
    const corrupt = {
        ...f.files,
        async write(name: string) {
            f.disk.set(name, new Blob(["corrupt"]));
        },
    };
    await assert.rejects(
        writeBackup({ ...f.access, files: corrupt }, null, chain, today),
    );
    assert.equal(f.saved, null);
});

test("checksum and replay reject tampering, skipped increments, and unrelated chains", async () => {
    const first = prepareBackup([item, state], null, chain, today)!;
    const second = prepareBackup([item], first.checkpoint, chain, today + 1)!;
    const third = prepareBackup([], second.checkpoint, chain, today + 2)!;
    assert.throws(() => replayBackups([first.file, third.file]), /missing/);
    const foreign = {
        ...second.file.payload,
        chainId: "22222222-2222-4222-8222-222222222222",
    };
    assert.throws(
        () =>
            replayBackups([
                first.file,
                { payload: foreign, checksum: checksum(foreign) },
            ]),
        /unrelated/,
    );
    const tampered = structuredClone(first.file);
    tampered.payload.records = [];
    await assert.rejects(
        decodeBackup(await encodeBackup(tampered)),
        /checksum/,
    );
    assert.equal(filename(first.file.payload), first.checkpoint.filename);
});

test("record property order does not create a redundant incremental backup", () => {
    const initial = prepareBackup(
        [{ collection: "items", id: "x", value: { id: "x", a: 1, b: 2 } }],
        null,
        chain,
        today,
    )!;
    assert.equal(
        prepareBackup(
            [{ collection: "items", id: "x", value: { b: 2, a: 1, id: "x" } }],
            initial.checkpoint,
            chain,
            today + 1,
        ),
        null,
    );
});
