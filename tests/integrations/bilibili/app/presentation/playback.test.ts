import assert from "node:assert/strict";
import { test } from "node:test";
import { videoProgress } from "../../../../../integrations/bilibili/app/presentation/playback.ts";
import { reconcileVideoMetadata } from "../../../../../integrations/bilibili/data/reconciliation/video/metadata.ts";
import { snapshot, status } from "../../fixtures.ts";
function setup() {
    const item = reconcileVideoMetadata(null, snapshot());
    const state = status(item);
    state.playback.parts["101"] = {
        latestPlayback: {
            viewedAt: 2000,
            positionSeconds: 30,
            durationSeconds: 60,
            completionReported: false,
        },
        completedAt: null,
        reportedCompletedAt: null,
    };
    return { item, state };
}
test("multipart progress sums recorded positions and keeps individual fractions", () => {
    const { item, state } = setup();
    const progress = videoProgress(item, state);
    assert.equal(progress.watched, 30);
    assert.equal(progress.total, 180);
    assert.deepEqual(
        progress.segments.map((part) => part.fraction),
        [0.5, 0],
    );
    state.state = "watched";
    assert.deepEqual(videoProgress(item, state), progress);
});
test("reported completion displays a full part without changing stored watched state", () => {
    const { item, state } = setup();
    state.playback.parts["101"]!.latestPlayback!.completionReported = true;
    state.playback.parts["101"]!.latestPlayback!.positionSeconds = null;
    state.playback.parts["101"]!.latestPlayback!.completionVerified = false;
    const progress = videoProgress(item, state);
    assert.equal(progress.segments[0]!.fraction, 1);
    assert.equal(progress.watched, 60);
    assert.equal(progress.total, 180);
    assert.equal(state.state, "unwatched");
    assert.equal(state.playback.parts["101"]!.completedAt, null);
});
test("stale or mismatched playback is not presented as current progress", () => {
    const { item, state } = setup();
    item.parts.entries[0]!.observation.contentChangedAt = 3000;
    assert.equal(videoProgress(item, state).watched, null);
    item.parts.entries[0]!.observation.contentChangedAt = null;
    state.playback.parts["101"]!.latestPlayback!.durationSeconds = 90;
    assert.equal(videoProgress(item, state).segments[0]!.fraction, null);
    state.playback.parts["101"]!.latestPlayback!.durationSeconds = 60;
    state.playback.parts["101"]!.latestPlayback!.positionSeconds = 80;
    assert.equal(videoProgress(item, state).segments[0]!.fraction, null);
});
test("retired parts are excluded and active parts follow metadata order", () => {
    const { item, state } = setup();
    item.parts.entries[0]!.observation.active = false;
    const progress = videoProgress(item, state);
    assert.equal(progress.total, 120);
    assert.equal(progress.watched, 0);
    assert.deepEqual(
        progress.segments.map((segment) => segment.id),
        ["202"],
    );
});
test("missing metadata uses known part evidence without claiming a complete inventory", () => {
    const { item, state } = setup();
    item.parts.entries = [];
    item.parts.complete = false;
    const progress = videoProgress(item, state);
    assert.equal(progress.total, null);
    assert.equal(progress.segments[0]!.total, 60);
    assert.equal(progress.watched, 30);
    state.playback.parts = {};
    assert.equal(videoProgress(item, state).total, null);
    state.playback.unattributed = {
        viewedAt: 2000,
        positionSeconds: 15,
        durationSeconds: null,
        completionReported: false,
    };
    assert.equal(videoProgress(item, state).watched, 15);
    assert.equal(videoProgress(item, state).total, null);
});
test("completion with unknown duration does not invent elapsed time or a display fraction", () => {
    const { item, state } = setup();
    item.parts.entries[0]!.durationSeconds = null;
    const evidence = state.playback.parts["101"]!.latestPlayback!;
    evidence.durationSeconds = null;
    evidence.positionSeconds = null;
    evidence.completionReported = true;
    const progress = videoProgress(item, state);
    assert.equal(progress.segments[0]!.fraction, null);
    assert.equal(progress.segments[0]!.watched, null);
    assert.equal(progress.watched, null);
    assert.equal(progress.total, null);
});
