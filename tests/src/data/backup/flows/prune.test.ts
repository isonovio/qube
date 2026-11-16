import assert from "node:assert/strict";
import { test } from "node:test";
import { writeBackup } from "../../../../../src/data/backup/flows/write.ts";
import { removeOldBackups } from "../../../../../src/data/backup/flows/prune.ts";
import { decodeBackup, encodeBackup } from "../../../../../src/data/backup/format/codec.ts";
import { replayBackups } from "../../../../../src/data/backup/replay.ts";
import { prepare } from "../../../../../src/data/backup/planning/prepare.ts";
import { chain, today, tomorrow, item, state, snapshot, fixture } from "../fixtures.ts";

test("cleanup retains the latest snapshot, its increments, and unrelated files", async () => {
    const f = fixture();
    await writeBackup(f.access, snapshot());
    const daily = await writeBackup(f.access, snapshot([item, state], f.saved, tomorrow));
    const latest = await writeBackup(
        f.access,
        prepare({ kind: "increment", records: [{ ...state, value: { state: "watched" } }], deleted: [], previous: daily, chainId: chain, now: tomorrow + 1000 })!,
    );
    assert.deepEqual(replayBackups([await decodeBackup(await f.files.read(daily.filename))]), [item, state]);
    f.disk.set("notes.txt", new Blob(["Leave alone"]));
    const other = prepare({ kind: "snapshot", records: [item], previous: null, chainId: "22222222-2222-4222-8222-222222222222", now: today })!;
    f.disk.set(other.checkpoint.filename, await encodeBackup(other.file));
    assert.equal(await removeOldBackups(f.files, latest), 1);
    assert.deepEqual(new Set(f.disk.keys()), new Set([daily.filename, latest.filename, "notes.txt", other.checkpoint.filename]));
    assert.equal(await removeOldBackups(f.files, latest), 0);
});

test("missing retained files and corrupt deletion candidates prevent any cleanup", async () => {
    const f = fixture();
    const first = await writeBackup(f.access, snapshot());
    const daily = await writeBackup(f.access, snapshot([item, state], first, tomorrow));
    const latest = await writeBackup(f.access, prepare({ kind: "increment", records: [], deleted: ['["items","video"]'], previous: daily, chainId: chain, now: tomorrow + 1 })!);
    const saved = f.disk.get(daily.filename)!;
    f.disk.delete(daily.filename);
    await assert.rejects(removeOldBackups(f.files, latest));
    assert.equal(f.disk.has(first.filename), true);
    f.disk.set(daily.filename, saved);
    f.disk.set(first.filename, new Blob(["corrupt"]));
    await assert.rejects(removeOldBackups(f.files, latest));
    assert.equal(f.disk.has(first.filename), true);
});
