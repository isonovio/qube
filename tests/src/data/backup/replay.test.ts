import type { RecordMigration } from "../../../../src/data/library/record-migration.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { prepare } from "../../../../src/data/backup/planning/prepare.ts";
import { replayBackups } from "../../../../src/data/backup/replay.ts";
import { checksum } from "../../../../src/data/backup/format/checksum.ts";
import { decodeBackup, encodeBackup } from "../../../../src/data/backup/format/codec.ts";
import { filename } from "../../../../src/data/backup/format/filename.ts";
import { recordKey } from "../../../../src/data/backup/models/record.ts";
import { chain, today, item, state, snapshot } from "./fixtures.ts";

test("checksums and replay reject tampering, skipped increments, and unrelated chains", async () => {
    const first = snapshot();
    const second = prepare({ kind: "increment", records: [], deleted: [recordKey(state)], previous: first.checkpoint, chainId: chain, now: today })!;
    const third = prepare({ kind: "increment", records: [], deleted: [recordKey(item)], previous: second.checkpoint, chainId: chain, now: today })!;
    assert.throws(() => replayBackups([first.file, third.file]), /missing/);
    const foreign = { ...second.file.payload, chainId: "22222222-2222-4222-8222-222222222222" };
    assert.throws(() => replayBackups([first.file, { payload: foreign, checksum: checksum(foreign) }]), /unrelated/);
    const tampered = structuredClone(first.file);
    tampered.payload.records = [];
    await assert.rejects(decodeBackup(await encodeBackup(tampered)), /checksum/);
    assert.equal(filename(first.file.payload), first.checkpoint.filename);
});

test("registered migrations transform replayed aggregates after original checksum verification", async () => {
    const { prepareSnapshot } = await import("../../../../src/data/backup/planning/snapshot.ts");
    const record = { identity: { integration: "example", id: "one" }, metadata: {}, status: { state: "unwatched" as const } };
    const file = prepareSnapshot([{ collection: "itemRecords", id: "one", value: record }], null, chain, today)!.file;
    const original = structuredClone(file);
    const migrations: RecordMigration[] = [
        { integration: "example", version: 1, item: (value) => ({ ...value, metadata: { migrated: true } }), feed: (value) => value, account: (value) => value },
    ];
    const result = replayBackups([file], migrations);
    assert.deepEqual(result[0]!.value, { ...record, metadata: { migrated: true } });
    assert.deepEqual(file, original);
    assert.deepEqual(replayBackups([file])[0]!.value, record);
    assert.throws(() => replayBackups([{ ...file, checksum: "invalid" }], migrations), /checksum/);
});
