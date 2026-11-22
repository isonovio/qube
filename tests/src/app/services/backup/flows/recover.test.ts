import assert from "node:assert/strict";
import { test } from "node:test";
import { fixture, chain } from "../fixtures.ts";
import { readRecoverySnapshot } from "../../../../../../src/app/services/backup/flows/replay.ts";
import { prepareFolderRecovery } from "../../../../../../src/app/services/backup/flows/recover.ts";
import { createSnapshot } from "../../../../../../src/data/snapshot/arithmetic/snapshot.ts";
import { createIncrement } from "../../../../../../src/data/snapshot/arithmetic/increment.ts";
import { encodeSnapshot } from "../../../../../../src/data/snapshot/format/codec.ts";
import { filename } from "../../../../../../src/data/snapshot/format/filename.ts";
import { recordKey, type SnapshotRecord } from "../../../../../../src/data/snapshot/models/record.ts";
import type { SnapshotResult } from "../../../../../../src/data/snapshot/models/file.ts";
import { itemRecord } from "../../../../data/fixtures.ts";
import { itemKey } from "../../../../../../src/data/models/item.ts";

function record(id: string): SnapshotRecord {
    const value = itemRecord(id);
    return { collection: "itemRecords", id: itemKey(value.identity), value };
}
function head(result: SnapshotResult) {
    return { ...result.file.payload, checksum: result.file.checksum, hashes: result.hashes };
}
async function diskWith(...results: SnapshotResult[]) {
    const disk = fixture();
    for (const result of results) disk.disk.set(filename(result.file.payload), await encodeSnapshot(result.file));
    return disk;
}
const validators = [{ integration: "example", validate() {} }];

test("folder replay selects the newest chain, starts at its latest snapshot, and applies increments and deletions", async () => {
    const old = createSnapshot([record("old")], crypto.randomUUID(), 1, 10);
    const first = createSnapshot([record("first")], chain, 1, 20);
    const daily = createSnapshot([record("daily")], chain, 10, 30);
    const next = createIncrement([record("new")], [recordKey(record("daily"))], head(daily), 40)!;
    const disk = await diskWith(old, first, daily, next);
    disk.disk.set(filename(first.file.payload), new Blob(["obsolete corrupted prefix"]));
    disk.disk.set("notes.txt", new Blob(["unrelated"]));
    const restored = await readRecoverySnapshot(disk.files);
    assert.deepEqual(restored.payload.records, [record("new")]);
    assert.equal(restored.payload.createdAt, 40);
    const names = [...disk.disk.keys()];
    let replacements = 0;
    let connects = 0;
    const candidate = await prepareFolderRecovery(
        disk.files,
        {
            async replace(records) {
                replacements++;
                assert.deepEqual(records.items, [itemRecord("new")]);
            },
        },
        validators,
        async () => {
            assert.equal(replacements, 1);
            connects++;
        },
    );
    assert.equal(candidate.preview.items, 1);
    assert.equal(replacements, 0);
    assert.equal(connects, 0);
    await candidate.restore();
    assert.equal(connects, 1);
    assert.deepEqual([...disk.disk.keys()], names);
});

test("missing increments, corrupt newest files, filename mismatches and empty folders fail without fallback", async () => {
    const first = createSnapshot([record("first")], chain, 1, 10);
    const second = createIncrement([record("second")], [], head(first), 20)!;
    const third = createIncrement([record("third")], [], head(second), 30)!;
    const gap = await diskWith(first, third);
    await assert.rejects(readRecoverySnapshot(gap.files), /missing or unrelated/);
    gap.disk.set(filename(third.file.payload), new Blob(["broken"]));
    await assert.rejects(readRecoverySnapshot(gap.files));
    const mismatched = await diskWith(first);
    mismatched.disk.set(filename(third.file.payload), await encodeSnapshot(second.file));
    await assert.rejects(readRecoverySnapshot(mismatched.files), /filename/);
    await assert.rejects(readRecoverySnapshot(fixture().files), /No Qube backup/);
});

test("folder changes after preview and failed library commits never connect the folder", async () => {
    const first = createSnapshot([record("first")], chain, 1, 10);
    const disk = await diskWith(first);
    let connects = 0;
    let writes = 0;
    const candidate = await prepareFolderRecovery(
        disk.files,
        {
            async replace() {
                writes++;
            },
        },
        validators,
        async () => {
            connects++;
        },
    );
    const next = createIncrement([record("next")], [], head(first), 20)!;
    disk.disk.set(filename(next.file.payload), await encodeSnapshot(next.file));
    await assert.rejects(candidate.restore(), /changed after preview/);
    assert.equal(writes, 0);
    assert.equal(connects, 0);
    const failing = await prepareFolderRecovery(
        disk.files,
        {
            async replace() {
                throw new Error("Write failed");
            },
        },
        validators,
        async () => {
            connects++;
        },
    );
    await assert.rejects(failing.restore(), /Write failed/);
    assert.equal(connects, 0);
});

test("connection failure after successful restore is reported as partial success", async () => {
    const disk = await diskWith(createSnapshot([], chain, 1, 10));
    let writes = 0;
    const candidate = await prepareFolderRecovery(
        disk.files,
        {
            async replace() {
                writes++;
            },
        },
        [],
        async () => {
            throw new Error("Connection state could not be saved");
        },
    );
    const result = await candidate.restore();
    assert.equal(writes, 1);
    assert.match(result?.warning ?? "", /library was restored/);
});
