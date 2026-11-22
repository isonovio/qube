import assert from "node:assert/strict";
import { test } from "node:test";
import { prepare } from "../../../../../../src/app/services/backup/planning/prepare.ts";
import { recordKey } from "../../../../../../src/data/snapshot/models/record.ts";
import { replayChain } from "../../../../../../src/data/snapshot/arithmetic/replay.ts";
import { chain, today, tomorrow, item, state, snapshot } from "../fixtures.ts";

test("explicit deltas omit unchanged records and replay updates and deletions exactly", () => {
    const first = snapshot();
    const watched = { ...state, value: { state: "watched", custom: { progress: 42 } } };
    const request = { kind: "increment" as const, records: [item, watched], deleted: [], previous: first.checkpoint, chainId: chain, now: today + 1 };
    const next = prepare(request)!;
    assert.deepEqual(next.file.payload.records, [watched]);
    assert.deepEqual(replayChain([first.file, next.file]), [item, watched]);
    assert.equal(prepare({ ...request, previous: next.checkpoint }), null);
    const deletion = prepare({ ...request, records: [], deleted: [recordKey(item)], previous: next.checkpoint })!;
    assert.deepEqual(replayChain([first.file, next.file, deletion.file]), [watched]);
});

test("explicit snapshots are independent even on the same day and increments require a matching chain and day", () => {
    const first = snapshot();
    const second = snapshot([item], first.checkpoint);
    assert.equal(second.file.payload.previousChecksum, null);
    assert.deepEqual(replayChain([second.file]), [item]);
    const request = { kind: "increment" as const, records: [item], deleted: [], previous: first.checkpoint, chainId: chain, now: tomorrow };
    assert.throws(() => prepare(request), /snapshot/);
    assert.throws(() => prepare({ ...request, now: today, chainId: "other" }), /snapshot/);
});

test("reordered object properties do not create redundant increments; conflicting changes are rejected", () => {
    const record = { ...item, value: { id: "x", a: 1, b: 2 } };
    const initial = snapshot([record]);
    const request = { kind: "increment" as const, records: [{ ...record, value: { b: 2, a: 1, id: "x" } }], deleted: [], previous: initial.checkpoint, chainId: chain, now: today };
    assert.equal(prepare(request), null);
    assert.throws(() => prepare({ ...request, deleted: [recordKey(record)] }), /both saves and deletes/);
    assert.throws(() => prepare({ ...request, records: [record, record] }), /Duplicate/);
    assert.throws(() => snapshot([record, record]), /Duplicate/);
});
