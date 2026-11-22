import assert from "node:assert/strict";
import { test } from "node:test";

import { reconcileVideoSnapshot } from "#integrations/bilibili/data/reconciliation/video/snapshot.ts";
import { snapshot } from "#tests/integrations/bilibili/fixtures.ts";

test("snapshot reconciliation consumes and returns aggregates without persistence instructions", () => {
    const original = reconcileVideoSnapshot(null, snapshot());
    const previous = { ...original, extension: { retained: true }, status: { ...original.status, state: "watch_later" as const, custom: "retained" } };
    const before = structuredClone(previous);
    const fetched = snapshot(2000);
    fetched.metadata.title = "Updated";
    const next = reconcileVideoSnapshot(previous, fetched);
    assert.equal(next.metadata.title, "Updated");
    assert.equal(next.status.state, "watch_later");
    assert.deepEqual((next as typeof previous).extension, previous.extension);
    assert.equal((next.status as typeof previous.status).custom, "retained");
    assert.equal("feeds" in next, false);
    assert.equal("fetchedAt" in next, false);
    assert.deepEqual(previous, before);
});

test("aggregate reconciliation rejects a mismatched previous identity", () => {
    const original = reconcileVideoSnapshot(null, snapshot());
    const other = { ...original, identity: { ...original.identity, id: "BVother" } };
    assert.throws(() => reconcileVideoSnapshot(other, snapshot(2000)), /identity/);
});
