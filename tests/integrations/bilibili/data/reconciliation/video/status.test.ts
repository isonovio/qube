import assert from "node:assert/strict";
import { test } from "node:test";
import type { BilibiliVideoStatus, PartProgress } from "../../../../../../integrations/bilibili/data/models/video.ts";
import { reconcileVideoMetadata } from "../../../../../../integrations/bilibili/data/reconciliation/video/metadata.ts";
import { reconcileVideoStatus } from "../../../../../../integrations/bilibili/data/reconciliation/video/status.ts";
import { snapshot, status } from "../../../fixtures.ts";
function progress(positionSeconds: number | null, durationSeconds: number | null, viewedAt: number = 1500, completionReported: boolean = false): PartProgress {
    return {
        latestPlayback: {
            positionSeconds,
            durationSeconds,
            viewedAt,
            completionReported,
        },
        completedAt: null,
        reportedCompletedAt: null,
    };
}
function completeStatus(): {
    item: ReturnType<typeof reconcileVideoMetadata>;
    incoming: BilibiliVideoStatus;
} {
    const item = reconcileVideoMetadata(null, snapshot());
    const incoming = status(item);
    incoming.playback.parts = { "101": progress(60, 60), "202": progress(120, 120) };
    return { item, incoming };
}
test("partial playback preserves the selected state", () => {
    const item = reconcileVideoMetadata(null, snapshot());
    const previous = status(item);
    previous.state = "watched";
    const incoming = status(item);
    incoming.playback.parts["101"] = progress(10, 60);
    const result = reconcileVideoStatus(previous, incoming, item);
    assert.equal(result.state, "watched");
    assert.equal(result.playback.parts["101"]?.completedAt, null);
    assert.equal(result.playback.parts["202"], undefined);
    assert.deepEqual(previous.playback.parts, {});
});
test("completion of every active part sets watched; one part or a rounded percentage does not", () => {
    const { item, incoming } = completeStatus();
    const partial = {
        ...incoming,
        playback: {
            parts: { "101": incoming.playback.parts["101"]! },
            unattributed: null,
        },
    };
    const first = reconcileVideoStatus(status(item), partial, item);
    assert.equal(first.state, "unwatched");
    partial.playback.parts["101"] = progress(59.999, 60);
    assert.equal(reconcileVideoStatus(status(item), partial, item).state, "unwatched");
    const result = reconcileVideoStatus(
        first,
        {
            ...incoming,
            playback: {
                parts: { "202": incoming.playback.parts["202"]! },
                unattributed: null,
            },
        },
        item,
    );
    assert.equal(result.state, "watched");
    assert.equal(result.playback.parts["101"]?.completedAt, 1500);
    assert.equal(result.playback.parts["202"]?.completedAt, 1500);
});
test("imported completion can override manual unwatched, but a metadata-only refresh cannot", () => {
    const { item, incoming } = completeStatus();
    const previous = reconcileVideoStatus(status(item), incoming, item);
    previous.state = "unwatched";
    assert.equal(reconcileVideoStatus(previous, status(item), item).state, "unwatched");
    assert.equal(reconcileVideoStatus(previous, incoming, item).state, "watched");
    const partial = status(item);
    partial.playback.parts["101"] = progress(1, 60, 2000);
    assert.equal(reconcileVideoStatus(previous, partial, item).state, "unwatched");
});
test("new parts reopen once; a subsequent manual watched change sticks on unchanged metadata", () => {
    const original = reconcileVideoMetadata(null, snapshot());
    const previous = status(original);
    previous.state = "watched";
    const next = snapshot(2000);
    next.parts.push({
        position: 3,
        title: "Added",
        durationSeconds: 30,
        cid: "303",
    });
    const item = reconcileVideoMetadata(original, next);
    const opened = reconcileVideoStatus(previous, status(item), item);
    assert.equal(opened.state, "unwatched");
    assert.deepEqual(opened.knownPartIds, ["101", "202", "303"]);
    opened.state = "watched";
    assert.equal(reconcileVideoStatus(opened, status(item), item).state, "watched");
});
test("reordering and returning known CIDs do not reopen; replacement CIDs do", () => {
    const original = reconcileVideoMetadata(null, snapshot());
    const previous = status(original);
    previous.state = "watched";
    const next = snapshot(2000);
    next.parts = [
        { ...next.parts[1]!, position: 1 },
        { ...next.parts[0]!, position: 2 },
    ];
    const reordered = reconcileVideoMetadata(original, next);
    assert.equal(reconcileVideoStatus(previous, status(reordered), reordered).state, "watched");
    next.parts = [next.parts[0]!];
    const removed = reconcileVideoMetadata(original, next);
    const afterRemoval = reconcileVideoStatus(previous, status(removed), removed);
    const returned = reconcileVideoMetadata(removed, snapshot(3000));
    assert.equal(reconcileVideoStatus(afterRemoval, status(returned), returned).state, "watched");
    next.parts[0]!.cid = "303";
    next.fetchedAt = 4000;
    const replaced = reconcileVideoMetadata(returned, next);
    assert.equal(reconcileVideoStatus(previous, status(replaced), replaced).state, "unwatched");
});
test("partial rewatch updates position without discarding cumulative completion or rolling playback back", () => {
    const { item, incoming } = completeStatus();
    const previous = reconcileVideoStatus(status(item), incoming, item);
    const replay = status(item);
    replay.playback.parts["101"] = progress(1, 60, 2000);
    const result = reconcileVideoStatus(previous, replay, item);
    assert.equal(result.state, "watched");
    assert.equal(result.playback.parts["101"]?.latestPlayback?.positionSeconds, 1);
    assert.equal(result.playback.parts["101"]?.completedAt, 1500);
    const repeated = reconcileVideoStatus(result, incoming, item);
    assert.equal(repeated.playback.parts["101"]?.latestPlayback?.positionSeconds, 1);
    assert.equal(repeated.playback.parts["101"]?.completedAt, 1500);
    assert.deepEqual(JSON.parse(JSON.stringify(repeated)), repeated);
});
test("edits block old completion from promoting unwatched without clearing an existing watched decision", () => {
    const { item: original, incoming } = completeStatus();
    const previous = reconcileVideoStatus(status(original), incoming, original);
    const next = snapshot(2000);
    next.parts[0]!.durationSeconds = 80;
    const item = reconcileVideoMetadata(original, next);
    assert.equal(reconcileVideoStatus(previous, status(item), item).state, "watched");
    previous.state = "unwatched";
    assert.equal(reconcileVideoStatus(previous, incoming, item).state, "unwatched");
    const fresh = status(item);
    fresh.playback.parts["101"] = progress(80, 80, 2500);
    assert.equal(reconcileVideoStatus(previous, fresh, item).state, "watched");
});
test("duration mismatch, incomplete inventories, or an incoming watched flag alone cannot establish completion", () => {
    const { item, incoming } = completeStatus();
    const mismatch = structuredClone(incoming);
    mismatch.playback.parts["101"] = progress(180, 180);
    assert.equal(reconcileVideoStatus(status(item), mismatch, item).state, "unwatched");
    assert.equal(
        reconcileVideoStatus(status(item), incoming, {
            ...item,
            parts: { ...item.parts, complete: false },
        }).state,
        "unwatched",
    );
    assert.equal(reconcileVideoStatus(status(item), incoming, { ...item, parts: { ...item.parts, entries: [] } }).state, "unwatched");
    assert.equal(reconcileVideoStatus(status(item), { ...status(item), state: "watched" }, item).state, "unwatched");
});
test("completion sentinel can establish completion without a duration; zero duration cannot", () => {
    const { item, incoming } = completeStatus();
    incoming.playback.parts["101"] = progress(null, null, 1500, true);
    assert.equal(reconcileVideoStatus(status(item), incoming, item).state, "watched");
    incoming.playback.parts["101"] = progress(0, 0);
    assert.equal(reconcileVideoStatus(status(item), incoming, item).state, "unwatched");
});
test("reconciliation does not mutate inputs and rejects cross-item status", () => {
    const { item, incoming } = completeStatus();
    const previous = status(item);
    const copy = structuredClone({ previous, incoming, item });
    reconcileVideoStatus(previous, incoming, item);
    assert.deepEqual({ previous, incoming, item }, copy);
});
test("watch later survives partial playback and new parts; verified completion promotes it while ignored remains ignored", () => {
    const { item, incoming } = completeStatus();
    const previous = status(item);
    previous.state = "watch_later";
    const partial = status(item);
    partial.playback.parts["101"] = progress(10, 60);
    assert.equal(reconcileVideoStatus(previous, partial, item).state, "watch_later");
    const added = snapshot(2000);
    added.parts.push({
        position: 3,
        title: "Added",
        durationSeconds: 10,
        cid: "303",
    });
    const expanded = reconcileVideoMetadata(item, added);
    assert.equal(reconcileVideoStatus(previous, status(expanded), expanded).state, "watch_later");
    assert.equal(reconcileVideoStatus(previous, incoming, item).state, "watched");
    previous.state = "ignored";
    assert.equal(reconcileVideoStatus(previous, incoming, item).state, "ignored");
});
test("metadata refresh preserves ignored status when adding a part", () => {
    const fetched = snapshot();
    const item = reconcileVideoMetadata(null, fetched);
    const previous = status(item);
    previous.state = "ignored";
    fetched.fetchedAt = 2000;
    fetched.parts.push({
        position: 3,
        title: "Added",
        durationSeconds: 30,
        cid: "303",
    });
    const refreshed = reconcileVideoMetadata(item, fetched);
    const result = reconcileVideoStatus(previous, status(refreshed), refreshed);
    assert.equal(result.state, "ignored");
    assert.equal(result.playback.parts["303"], undefined);
});
