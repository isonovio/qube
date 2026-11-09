import assert from "node:assert/strict";
import { test } from "node:test";
import { reconcileVideo, type VideoSnapshot } from "../../../../integrations/bilibili/models/video-refresh.ts";
import { createVideoState, isPartWatched, markVideoWatched, videoId, videoWatchSummary, videoFeeds } from "../../../../integrations/bilibili/models/video.ts";
import { bilibiliUp } from "../../../../integrations/bilibili/models/feed.ts";
import { normalizeVideo } from "../../../../integrations/bilibili/api/video.ts";
import { videoSnapshot } from "../../../../integrations/bilibili/api/video-snapshot.ts";
import { createFeedUserState } from "../../../../src/models/feed.ts";

function snapshot(fetchedAt: number = 1000): VideoSnapshot {
    return {
        id: videoId("BVexample"), type: "bilibili_video", bvid: "BVexample",
        metadata: { url: "https://www.bilibili.com/video/BVexample/", title: "Video", thumbnailUrl: null, publishedAt: 500 },
        fetchedAt,
        creators: [bilibiliUp("10", "Creator")], creatorsComplete: true,
        parts: [
            { identifier: "101", position: 1, title: "First", durationSeconds: 60 },
            { identifier: "202", position: 2, title: "Second", durationSeconds: 120 },
        ],
        partsComplete: true,
    };
}

test("new parts reopen a watched item without changing independent user state", () => {
    const first = reconcileVideo(null, snapshot());
    const state = markVideoWatched(first, createVideoState(first), true);
    state.ignored = true;
    const before = structuredClone(state);
    const next = snapshot(2000);
    next.parts.push({ identifier: "303", position: 3, title: "Added", durationSeconds: 30 });
    const result = reconcileVideo(first, next);
    assert.deepEqual(videoWatchSummary(result, state), { watchedParts: 2, totalParts: 3, watched: false });
    assert.deepEqual(state, before);
    assert.equal(state.parts["303"], undefined);
    assert.equal(result.metadata.publishedAt, 500);
    assert.equal(result.firstSeenAt, 1000);
    assert.equal(result.parts[2]?.firstSeenAt, 2000);
    assert.equal(first.parts.length, 2);
});

test("reordering and renaming preserve viewing decisions by CID", () => {
    const first = reconcileVideo(null, snapshot());
    const state = markVideoWatched(first, createVideoState(first), true);
    state.parts["202"]!.manualWatched = false;
    const next = snapshot(2000);
    next.parts = [{ ...next.parts[1]!, position: 1, title: "Renamed" }, { ...next.parts[0]!, position: 2 }];
    const result = reconcileVideo(first, next);
    const moved = result.parts.find((part) => part.identifier === "101")!;
    assert.equal(moved.position, 2);
    assert.equal(isPartWatched(moved, state.parts["101"]), true);
    assert.equal(result.parts.find((part) => part.identifier === "202")?.title, "Renamed");
    assert.equal(videoWatchSummary(result, state).watchedParts, 1);
});

test("partial metadata cannot retire parts or establish completion; returning parts retain state", () => {
    const first = reconcileVideo(null, snapshot());
    const state = markVideoWatched(first, createVideoState(first), true);
    const next = snapshot(2000);
    next.parts = [next.parts[0]!];
    next.partsComplete = false;
    const partial = reconcileVideo(first, next);
    assert.equal(partial.parts.filter((part) => part.active).length, 2);
    assert.equal(videoWatchSummary(partial, state).watched, false);
    next.partsComplete = true;
    const retired = reconcileVideo(first, next);
    assert.equal(retired.parts[1]?.active, false);
    assert.equal(retired.parts[1]?.lastSeenAt, 1000);
    assert.equal(videoWatchSummary(retired, state).watched, true);
    const marked = markVideoWatched(retired, state, false);
    assert.equal(marked.parts["202"]?.manualWatched, true);
    const restored = reconcileVideo(retired, snapshot(3000));
    assert.equal(restored.parts[1]?.firstSeenAt, 1000);
    assert.equal(videoWatchSummary(restored, state).watched, true);
});

test("a replacement CID at the same position starts unwatched", () => {
    const first = reconcileVideo(null, snapshot());
    const state = markVideoWatched(first, createVideoState(first), true);
    const next = snapshot(2000);
    next.parts[0]!.identifier = "303";
    const result = reconcileVideo(first, next);
    assert.equal(result.parts.find((part) => part.identifier === "101")?.active, false);
    const replacement = result.parts.find((part) => part.identifier === "303")!;
    assert.equal(isPartWatched(replacement, state.parts[replacement.identifier]), false);
    assert.equal(state.parts["101"]?.manualWatched, true);
});

test("duration edits invalidate old automatic completion while preserving evidence and manual overrides", () => {
    const first = reconcileVideo(null, snapshot());
    const state = createVideoState(first);
    state.parts["101"] = {
        manualWatched: null, completedAt: 900,
        latestPlayback: { viewedAt: 900, positionSeconds: null, durationSeconds: 60, completionReported: true },
    };
    const before = structuredClone(state);
    const next = snapshot(2000);
    next.parts[0]!.durationSeconds = 80;
    const result = reconcileVideo(first, next);
    const part = result.parts[0]!;
    const viewing = state.parts["101"]!;
    assert.equal(part.contentChangedAt, 2000);
    assert.equal(isPartWatched(part, viewing), false);
    assert.equal(isPartWatched(part, { ...viewing, manualWatched: true }), true);
    assert.equal(isPartWatched(part, { ...viewing, completedAt: 2500 }), true);
    assert.equal(isPartWatched(part, { ...viewing, completedAt: 2500, manualWatched: false }), false);
    assert.deepEqual(state, before);
    const repeated = reconcileVideo(result, { ...next, fetchedAt: 3000 });
    assert.equal(repeated.parts[0]?.contentChangedAt, 2000);
    const unknown = snapshot(4000);
    unknown.parts[0]!.durationSeconds = null;
    const missingDuration = reconcileVideo(repeated, unknown);
    assert.equal(missingDuration.parts[0]?.durationSeconds, 80);
    assert.equal(missingDuration.parts[0]?.contentChangedAt, 2000);
});

test("partial rewatch does not clear completion; empty active inventory is not complete", () => {
    const item = reconcileVideo(null, snapshot());
    const state = createVideoState(item);
    state.parts["101"] = {
        manualWatched: null, completedAt: 800,
        latestPlayback: { viewedAt: 900, positionSeconds: 1, durationSeconds: 60, completionReported: false },
    };
    assert.equal(isPartWatched(item.parts[0]!, state.parts["101"]), true);
    assert.equal(videoWatchSummary({ ...item, parts: [] }, state).watched, false);
    assert.throws(() => videoWatchSummary(item, { ...state, itemId: "other" }), /different item/);
    assert.throws(() => markVideoWatched(item, { ...state, itemId: "other" }, true), /different item/);
});

test("creator refresh deduplicates feed relationships without inventing a follow or modifying preferences", () => {
    const first = reconcileVideo(null, snapshot());
    const feedState = createFeedUserState(first.creators[0]!);
    assert.equal(feedState.followed, false);
    feedState.followed = true;
    feedState.priority = 1;
    feedState.categories = ["coding"];
    const before = structuredClone(feedState);
    const next = snapshot(2000);
    next.metadata.title = "Updated title";
    next.metadata.publishedAt = 600;
    next.creators = [bilibiliUp("20", "New"), bilibiliUp("20", "New")];
    next.creatorsComplete = false;
    assert.equal(reconcileVideo(first, next).creators.length, 2);
    next.creatorsComplete = true;
    const result = reconcileVideo(first, next);
    assert.equal(result.metadata.title, "Updated title");
    assert.equal(result.metadata.publishedAt, 600);
    assert.deepEqual(videoFeeds(result), [{ itemId: result.id, feedId: "bilibili:up:20" }]);
    assert.deepEqual(feedState, before);
    next.metadata.publishedAt = null;
    assert.equal(reconcileVideo(result, { ...next, fetchedAt: 3000 }).metadata.publishedAt, 600);
});

test("stale requests cannot roll records back or reconcile different identities", () => {
    const first = reconcileVideo(null, snapshot(2000));
    assert.strictEqual(reconcileVideo(first, snapshot(1000)), first);
    assert.strictEqual(reconcileVideo(first, snapshot(2000)), first);
    assert.throws(() => reconcileVideo(first, { ...snapshot(3000), id: videoId("BVother"), bvid: "BVother" }), /different video/);
});

test("malformed complete snapshots cannot remove existing records", () => {
    const first = reconcileVideo(null, snapshot());
    const before = structuredClone(first);
    assert.throws(() => reconcileVideo(first, { ...snapshot(2000), parts: [] }), /at least one part/);
    assert.throws(() => reconcileVideo(first, { ...snapshot(2000), creators: [] }), /at least one creator/);
    const duplicate = snapshot(2000);
    duplicate.parts[1]!.identifier = "101";
    assert.throws(() => reconcileVideo(first, duplicate), /duplicate part/);
    const invalid = snapshot(2000);
    invalid.parts[0]!.position = 3;
    assert.throws(() => reconcileVideo(first, invalid), /consecutive/);
    assert.throws(() => reconcileVideo(first, { ...snapshot(2000), fetchedAt: NaN }), /timestamp/);
    assert.deepEqual(first, before);
});

test("tagged items and flavor-specific user state survive serialization separately", () => {
    const metadata = normalizeVideo({ code: 0, data: {
        bvid: "BVexample", title: "Current title", pic: "//images.example/cover.jpg", pubdate: 1700000000,
        owner: { mid: 10, name: "Creator", face: "https://images.example/avatar.jpg" }, videos: 1,
        pages: [{ cid: 101, page: 1, part: "First", duration: 60 }],
    } }, "BVexample");
    const item = reconcileVideo(null, videoSnapshot(metadata, 1700001000000));
    const state = markVideoWatched(item, createVideoState(item), false);
    state.parts["101"]!.latestPlayback = {
        viewedAt: 1700001000000, positionSeconds: 30, durationSeconds: 60, completionReported: false,
    };
    assert.equal(item.type, "bilibili_video");
    assert.equal(item.metadata.thumbnailUrl, "https://images.example/cover.jpg");
    assert.equal(item.creators[0]?.type, "bilibili_up");
    assert.equal(item.creators[0]?.metadata.thumbnailUrl, "https://images.example/avatar.jpg");
    assert.deepEqual(JSON.parse(JSON.stringify(item)), item);
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
    assert.equal("ignored" in item, false);
    assert.equal("manualWatched" in item.parts[0]!, false);
    assert.notEqual(videoId("10"), bilibiliUp("10", "Creator").id);
});
