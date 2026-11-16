import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeBackup, encodeBackup } from "../../../../../src/data/backup/format/codec.ts";
import { checksum } from "../../../../../src/data/backup/format/checksum.ts";
import { recordKey } from "../../../../../src/data/backup/models/record.ts";
import { prepare } from "../../../../../src/data/backup/planning/prepare.ts";
import { replayBackups } from "../../../../../src/data/backup/replay.ts";
import { chain, today } from "../fixtures.ts";

test("snapshot and increment checksums survive JSON normalization and compressed replay", async () => {
    const record = {
        collection: "itemRecords" as const,
        id: "video",
        value: { nested: [undefined, , { omitted: undefined }], date: new Date("2026-11-15T12:00:00Z"), duration: NaN },
    };
    const first = prepare({ kind: "snapshot", records: [record], previous: null, chainId: chain, now: today })!;
    const snapshot = await decodeBackup(await encodeBackup(first.file));
    const normalized = snapshot.payload.records[0]!;
    assert.deepEqual(snapshot.payload.records, JSON.parse(JSON.stringify([record])));
    assert.equal(first.checkpoint.hashes[recordKey(record)], checksum(normalized.value));
    assert.equal(prepare({ kind: "increment", records: [normalized], deleted: [], previous: first.checkpoint, chainId: chain, now: today }), null);
    const changed = { ...record, value: { ...record.value, nested: [undefined, undefined, { omitted: undefined }], duration: 90 } };
    const next = prepare({ kind: "increment", records: [changed], deleted: [], previous: first.checkpoint, chainId: chain, now: today })!;
    const increment = await decodeBackup(await encodeBackup(next.file));
    assert.deepEqual(replayBackups([snapshot, increment]), JSON.parse(JSON.stringify([changed])));
});
