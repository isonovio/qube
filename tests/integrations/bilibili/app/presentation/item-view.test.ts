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
test("Bilibili matches CID playback before exposing ordered minimal parts and keeps its source untouched", () => {
    const source = record();
    source.metadata.parts.entries[0]!.position = 2;
    source.metadata.parts.entries[1]!.position = 1;
    const original = structuredClone(source);
    const view = itemView(source);
    assert.deepEqual(view.metadata.parts(), [
        { duration: 120, position: 1 },
        { duration: 60, position: 2 },
    ]);
    assert.deepEqual(view.status.parts(), [{ position: 0 }, { position: 30 }]);
    assert.deepEqual(Object.keys(view.metadata).sort(), ["parts", "publishedAt", "thumbnailUrl", "title", "url"]);
    assert.deepEqual(Object.keys(view.status).sort(), ["parts", "state"]);
    assert.equal(view.duration(), 180);
    assert.deepEqual(source, original);
    source.metadata.parts.entries[0]!.observation.active = false;
    assert.deepEqual(itemView(source).status.parts(), [{ position: 0 }]);
});
test("stale evidence and incomplete inventories are resolved inside the integration", () => {
    const source = record();
    source.metadata.parts.entries[0]!.durationSeconds = 90;
    source.metadata.parts.complete = false;
    const view = itemView(source);
    assert.deepEqual(view.status.parts(), [{ position: null }, { position: 0 }]);
    assert.equal(view.duration(), null);
    assert.equal(source.status.playback.parts["101"]!.latestPlayback!.positionSeconds, 30);
});
test("unattributed playback supplies a generic part without exposing attribution details", () => {
    const source = record();
    source.metadata.parts.entries = [];
    source.metadata.parts.complete = false;
    source.status.playback.parts = {};
    source.status.playback.unattributed = { viewedAt: 2000, positionSeconds: 20, durationSeconds: 100, completionReported: false };
    const view = itemView(source);
    assert.deepEqual(view.metadata.parts(), [{ duration: 100, position: 1 }]);
    assert.deepEqual(view.status.parts(), [{ position: 20 }]);
    assert.equal(view.duration(), null);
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
    assert.equal("contentChangedAt" in view.metadata.parts()[0]!, false);
});
