import assert from "node:assert/strict";
import { test } from "node:test";
import { validateSnapshotFile } from "../../../../../src/data/snapshot/format/validation.ts";
import { checksum } from "../../../../../src/data/snapshot/format/checksum.ts";
import { snapshot } from "../../../app/services/backup/fixtures.ts";

test("backup validation preserves original payload extensions and checksums them before any conversion", () => {
    const original = snapshot().file;
    const payload = { ...original.payload, extension: { future: [1, 2] }, records: original.payload.records.map((record) => ({ ...record, future: "retained" })) };
    const file = { payload, checksum: checksum(payload), extra: "retained" };
    assert.strictEqual(validateSnapshotFile(file), file);
    assert.throws(() => validateSnapshotFile({ ...file, payload: { ...payload, extension: { future: [1] } } }), /checksum/);
    for (const version of [1, 2, 3, 4, 5, 6]) {
        const versioned = { ...payload, version };
        assert.doesNotThrow(() => validateSnapshotFile({ payload: versioned, checksum: checksum(versioned) }));
    }
});

test("backup schemas reject malformed structure even with a matching checksum", () => {
    const original = snapshot().file.payload;
    const invalid = [
        { ...original, sequence: 0 },
        { ...original, version: 7 },
        { ...original, records: [{ collection: "unknown", id: "x", value: {} }] },
        { ...original, records: [{ collection: "items", id: "x" }] },
        { ...original, deleted: ["x"] },
        { ...original, kind: "increment", previousChecksum: null },
    ];
    for (const payload of invalid) assert.throws(() => validateSnapshotFile({ payload, checksum: checksum(payload) }), /invalid/);
    const duplicate = { ...original, records: [original.records[0]!, original.records[0]!] };
    assert.throws(() => validateSnapshotFile({ payload: duplicate, checksum: checksum(duplicate) }), /duplicate/);
});
