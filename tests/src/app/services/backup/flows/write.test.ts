import assert from "node:assert/strict";
import { test } from "node:test";
import { writeBackup, validatePrevious } from "../../../../../../src/app/services/backup/flows/write.ts";
import { decodeSnapshot } from "../../../../../../src/data/snapshot/format/codec.ts";
import { prepare } from "../../../../../../src/app/services/backup/planning/prepare.ts";
import { chain, today, tomorrow, item, state, snapshot, fixture } from "../fixtures.ts";

test("interrupted file writes do not advance the checkpoint and the prepared increment can be retried", async () => {
    const f = fixture();
    const first = await writeBackup(f.access, snapshot());
    const plan = prepare({ kind: "increment", records: [{ ...state, value: { state: "watched" } }], deleted: [], previous: first, chainId: chain, now: today + 1000 })!;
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
    await assert.rejects(writeBackup(failing, plan), /Disk unavailable/);
    assert.equal(f.saved, first);
    const retried = await writeBackup(f.access, plan);
    assert.equal(retried.sequence, 2);
    assert.equal(f.disk.size, 2);
    assert.deepEqual((await decodeSnapshot(await f.files.read(retried.filename))).payload.records[0]?.value, { state: "watched" });
});

test("checkpoint-save failure leaves the old checkpoint and a new-day snapshot can replace the unacknowledged file", async () => {
    const f = fixture();
    const first = await writeBackup(f.access, snapshot());
    const failed = snapshot([item], first, today + 1000);
    await assert.rejects(
        writeBackup(
            {
                ...f.access,
                async save() {
                    throw new Error("Checkpoint failed");
                },
            },
            failed,
        ),
        /Checkpoint failed/,
    );
    assert.equal(f.saved, first);
    const retried = await writeBackup(f.access, snapshot([item], first, tomorrow));
    assert.equal(retried.sequence, 2);
    assert.equal(f.disk.size, 2);
    assert.equal((await decodeSnapshot(await f.files.read(retried.filename))).payload.kind, "snapshot");
});

test("read-back verification rejects corrupt output before saving a checkpoint", async () => {
    const f = fixture();
    const corrupt = {
        ...f.files,
        async write(name: string) {
            f.disk.set(name, new Blob(["corrupt"]));
        },
    };
    await assert.rejects(writeBackup({ ...f.access, files: corrupt }, snapshot()));
    assert.equal(f.saved, null);
});

test("previous-file validation rejects missing, corrupt and mismatched heads", async () => {
    const f = fixture();
    const first = await writeBackup(f.access, snapshot());
    await validatePrevious(f.files, first, chain);
    await assert.rejects(validatePrevious(f.files, { ...first, checksum: "wrong" }, chain), /changed/);
    f.disk.set(first.filename, new Blob(["broken"]));
    await assert.rejects(validatePrevious(f.files, first, chain));
    f.disk.delete(first.filename);
    await assert.rejects(validatePrevious(f.files, first, chain), /missing/);
});
