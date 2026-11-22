import assert from "node:assert/strict";
import { test } from "node:test";
import { createSnapshot } from "../../../../../src/data/snapshot/arithmetic/snapshot.ts";
import { createIncrement } from "../../../../../src/data/snapshot/arithmetic/increment.ts";
import { replayChain } from "../../../../../src/data/snapshot/arithmetic/replay.ts";

// Daily rollover is backup policy; snapshot arithmetic only knows the supplied chain.
test("shared arithmetic creates and replays increments independently of backup days and library revisions", () => {
    const original = { collection: "itemRecords" as const, id: "one", value: { title: "Original" } };
    const first = createSnapshot([original], "11111111-1111-4111-8111-111111111111", 1, 1000);
    const head = { chainId: first.file.payload.chainId, sequence: 1, checksum: first.file.checksum, hashes: first.hashes };
    const before = structuredClone(head);
    const changed = { ...original, value: { title: "Updated" } };
    const next = createIncrement([changed], [], head, 86401000)!;
    assert.deepEqual(replayChain([first.file, next.file]), [changed]);
    assert.deepEqual(head, before);
    assert.equal(createIncrement([original], [], head, 86401000), null);
    assert.equal("snapshotDay" in next, false);
    assert.equal("libraryRevision" in next, false);
});
