import { needsMetadata } from "../../../../../integrations/bilibili/app/metadata/policy.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMetadataQueue } from "../../../../../src/app/services/metadata/queue.ts";
import type { BilibiliVideoRecord } from "../../../../../integrations/bilibili/data/models/video-record.ts";
import { reconcileVideoMetadata } from "../../../../../integrations/bilibili/data/reconciliation/video/metadata.ts";
import { snapshot, status } from "../../../../integrations/bilibili/fixtures.ts";
function record(id: string): BilibiliVideoRecord {
    const item = reconcileVideoMetadata(null, snapshot());
    return { identity: { integration: "bilibili", id }, metadata: item, status: status(item) };
}
test("automatic metadata requests are serialized and deduplicated", async () => {
    const calls: string[] = [];
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
        release = resolve;
    });
    const load = createMetadataQueue(async ({ identity }) => {
        calls.push(identity.id);
        if (identity.id === "first") await gate;
    });
    const first = load(record("first"));
    const duplicate = load(record("first"));
    const second = load(record("second"));
    assert.equal(first, duplicate);
    await Promise.resolve();
    assert.deepEqual(calls, ["first"]);
    release();
    await Promise.all([first, second]);
    assert.deepEqual(calls, ["first", "second"]);
    await load(record("first"));
    assert.equal(calls.length, 3);
});
test("failed metadata requests do not loop or block other videos and can be retried", async () => {
    let failures = 0;
    const calls: string[] = [];
    const load = createMetadataQueue(async ({ identity }) => {
        calls.push(identity.id);
        if (identity.id === "first" && failures++ === 0) throw new Error("Network failure");
    });
    await assert.rejects(load(record("first")), /Network failure/);
    await assert.rejects(load(record("first")), /Network failure/);
    await load(record("second"));
    await load(record("first"), true);
    assert.deepEqual(calls, ["first", "second", "first"]);
});
test("full details expire independently of partial metadata fetches", () => {
    const saved = record("test");
    saved.metadata.thumbnailUrl = "https://example.com/image.jpg";
    saved.metadata.publishedAt = 1;
    saved.metadata.parts.complete = true;
    saved.metadata.observation.completeFetchedAt = 1000;
    saved.metadata.observation.fetchedAt = 1000 + 86400000;
    assert.equal(needsMetadata(saved, 1001), false);
    assert.equal(needsMetadata(saved, 1000 + 86400000), true);
    saved.metadata.observation.completeFetchedAt = null;
    assert.equal(needsMetadata(saved, 1001), true);
});
