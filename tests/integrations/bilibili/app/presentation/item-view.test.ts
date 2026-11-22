import assert from "node:assert/strict";
import { test } from "node:test";
import { itemView } from "../../../../../integrations/bilibili/app/presentation/item-view.ts";
import { videoIdentity } from "../../../../../integrations/bilibili/data/models/video.ts";
import { reconcileVideoMetadata } from "../../../../../integrations/bilibili/data/reconciliation/video/metadata.ts";
import { snapshot, status } from "../../fixtures.ts";
function record() {
    const metadata = reconcileVideoMetadata(null, snapshot());
    const userState = status(metadata);
    userState.playback.parts["101"] = {
        latestPlayback: { viewedAt: 2000, positionSeconds: 30, durationSeconds: 60, completionReported: false },
        completedAt: null,
        reportedCompletedAt: null,
    };
    return { identity: videoIdentity("BVexample"), metadata, status: userState };
}
test("Bilibili matches CID playback before exposing one ordered playback view and keeps its source untouched", () => {
    const source = record();
    source.metadata.parts.entries[0]!.position = 2;
    source.metadata.parts.entries[1]!.position = 1;
    const original = structuredClone(source);
    const view = itemView(source);
    assert.deepEqual(view.playback, {
        segments: [
            { id: "202", total: 120, position: 1, watched: 0, fraction: 0 },
            { id: "101", total: 60, position: 2, watched: 30, fraction: 0.5 },
        ],
        watched: 30,
        total: 180,
    });
    assert.deepEqual(Object.keys(view.metadata).sort(), ["publishedAt", "thumbnailUrl", "title", "url"]);
    assert.deepEqual(Object.keys(view.status), ["state"]);
    assert.deepEqual(source, original);
    source.metadata.parts.entries[0]!.observation.active = false;
    assert.deepEqual(
        itemView(source).playback.segments.map((part) => part.watched),
        [0],
    );
});
test("stale evidence and incomplete inventories are resolved inside the integration", () => {
    const source = record();
    source.metadata.parts.entries[0]!.durationSeconds = 90;
    source.metadata.parts.complete = false;
    const view = itemView(source);
    assert.deepEqual(
        view.playback.segments.map((part) => part.watched),
        [null, 0],
    );
    assert.equal(view.playback.total, null);
    assert.equal(source.status.playback.parts["101"]!.latestPlayback!.positionSeconds, 30);
});
test("unattributed playback supplies a generic part without exposing attribution details", () => {
    const source = record();
    source.metadata.parts.entries = [];
    source.metadata.parts.complete = false;
    source.status.playback.parts = {};
    source.status.playback.unattributed = { viewedAt: 2000, positionSeconds: 20, durationSeconds: 100, completionReported: false };
    const view = itemView(source);
    assert.deepEqual(view.playback.segments, [{ id: "unknown", total: 100, watched: 20, fraction: 0.2, position: 1 }]);
    assert.equal(view.playback.total, null);
    assert.equal("unattributedPlayback" in view.status, false);
});
test("integration supplies ordering time without exposing dynamics or content-change fields", () => {
    const source = record();
    source.metadata.publishedAt = null;
    source.metadata.activityAt = 2000;
    assert.equal(itemView(source).sortTime, 2000);
    source.metadata.parts.entries[0]!.observation.contentChangedAt = 3000;
    const view = itemView(source);
    assert.equal(view.sortTime, 3000);
    assert.equal(view.metadata.publishedAt, null);
    assert.equal("activityAt" in view.metadata, false);
    assert.equal("contentChangedAt" in view.playback.segments[0]!, false);
});
