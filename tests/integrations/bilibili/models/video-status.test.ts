import assert from "node:assert/strict";
import { test } from "node:test";
import { reconcileMetadata } from "../../../../integrations/bilibili/models/video-refresh.ts";
import { reconcileStatus } from "../../../../integrations/bilibili/models/video-status.ts";
import type { BilibiliVideoStatus, PartProgress } from "../../../../integrations/bilibili/models/video.ts";
import { snapshot, status } from "../fixtures.ts";

function progress(positionSeconds: number | null, durationSeconds: number | null, viewedAt: number = 1500, completionReported: boolean = false): PartProgress {
    return { latestPlayback: { positionSeconds, durationSeconds, viewedAt, completionReported }, completedAt: null };
}

function completeStatus(): { item: ReturnType<typeof reconcileMetadata>; incoming: BilibiliVideoStatus } {
    const item = reconcileMetadata(null, snapshot());
    const incoming = status(item);
    incoming.parts = { "101": progress(60, 60), "202": progress(120, 120) };
    return { item, incoming };
}

test("marking watched is a boolean change and partial playback preserves it and ignored", () => {
    const item = reconcileMetadata(null, snapshot());
    const previous = status(item);
    previous.watched = true;
    previous.ignored = true;
    const incoming = status(item);
    incoming.parts["101"] = progress(10, 60);
    const result = reconcileStatus(previous, incoming, item);
    assert.equal(result.watched, true);
    assert.equal(result.ignored, true);
    assert.equal(result.parts["101"]?.completedAt, null);
    assert.equal(result.parts["202"], undefined);
    assert.deepEqual(previous.parts, {});
});

test("completion of every active part sets watched; one part or a rounded percentage does not", () => {
    const { item, incoming } = completeStatus();
    const partial = { ...incoming, parts: { "101": incoming.parts["101"]! } };
    const first = reconcileStatus(status(item), partial, item);
    assert.equal(first.watched, false);
    partial.parts["101"] = progress(59.999, 60);
    assert.equal(reconcileStatus(status(item), partial, item).watched, false);
    const result = reconcileStatus(first, { ...incoming, parts: { "202": incoming.parts["202"]! } }, item);
    assert.equal(result.watched, true);
    assert.equal(result.parts["101"]?.completedAt, 1500);
    assert.equal(result.parts["202"]?.completedAt, 1500);
});

test("imported completion can override manual unwatched, but a metadata-only refresh cannot", () => {
    const { item, incoming } = completeStatus();
    const previous = reconcileStatus(status(item), incoming, item);
    previous.watched = false;
    assert.equal(reconcileStatus(previous, status(item), item).watched, false);
    assert.equal(reconcileStatus(previous, incoming, item).watched, true);
    const partial = status(item);
    partial.parts["101"] = progress(1, 60, 2000);
    assert.equal(reconcileStatus(previous, partial, item).watched, false);
});

test("new parts reopen once; a subsequent manual watched change sticks on unchanged metadata", () => {
    const original = reconcileMetadata(null, snapshot());
    const previous = status(original);
    previous.watched = true;
    previous.ignored = true;
    const next = snapshot(2000);
    next.parts.push({ identifier: "303", position: 3, title: "Added", durationSeconds: 30 });
    const item = reconcileMetadata(original, next);
    const opened = reconcileStatus(previous, status(item), item);
    assert.equal(opened.watched, false);
    assert.equal(opened.ignored, true);
    assert.deepEqual(opened.knownPartIds, ["101", "202", "303"]);
    opened.watched = true;
    assert.equal(reconcileStatus(opened, status(item), item).watched, true);
});

test("reordering and returning known CIDs do not reopen; replacement CIDs do", () => {
    const original = reconcileMetadata(null, snapshot());
    const previous = status(original);
    previous.watched = true;
    const next = snapshot(2000);
    next.parts = [{ ...next.parts[1]!, position: 1 }, { ...next.parts[0]!, position: 2 }];
    const reordered = reconcileMetadata(original, next);
    assert.equal(reconcileStatus(previous, status(reordered), reordered).watched, true);
    next.parts = [next.parts[0]!];
    const removed = reconcileMetadata(original, next);
    const afterRemoval = reconcileStatus(previous, status(removed), removed);
    const returned = reconcileMetadata(removed, snapshot(3000));
    assert.equal(reconcileStatus(afterRemoval, status(returned), returned).watched, true);
    next.parts[0]!.identifier = "303";
    next.fetchedAt = 4000;
    const replaced = reconcileMetadata(returned, next);
    assert.equal(reconcileStatus(previous, status(replaced), replaced).watched, false);
});

test("partial rewatch updates position without discarding cumulative completion or rolling playback back", () => {
    const { item, incoming } = completeStatus();
    const previous = reconcileStatus(status(item), incoming, item);
    const replay = status(item);
    replay.parts["101"] = progress(1, 60, 2000);
    const result = reconcileStatus(previous, replay, item);
    assert.equal(result.watched, true);
    assert.equal(result.parts["101"]?.latestPlayback?.positionSeconds, 1);
    assert.equal(result.parts["101"]?.completedAt, 1500);
    const repeated = reconcileStatus(result, incoming, item);
    assert.equal(repeated.parts["101"]?.latestPlayback?.positionSeconds, 1);
    assert.equal(repeated.parts["101"]?.completedAt, 1500);
    assert.deepEqual(JSON.parse(JSON.stringify(repeated)), repeated);
});

test("edits block old completion from promoting unwatched without clearing an existing watched decision", () => {
    const { item: original, incoming } = completeStatus();
    const previous = reconcileStatus(status(original), incoming, original);
    const next = snapshot(2000);
    next.parts[0]!.durationSeconds = 80;
    const item = reconcileMetadata(original, next);
    assert.equal(reconcileStatus(previous, status(item), item).watched, true);
    previous.watched = false;
    assert.equal(reconcileStatus(previous, incoming, item).watched, false);
    const fresh = status(item);
    fresh.parts["101"] = progress(80, 80, 2500);
    assert.equal(reconcileStatus(previous, fresh, item).watched, true);
});

test("duration mismatch, incomplete inventories, or an incoming watched flag alone cannot establish completion", () => {
    const { item, incoming } = completeStatus();
    const mismatch = structuredClone(incoming);
    mismatch.parts["101"] = progress(180, 180);
    assert.equal(reconcileStatus(status(item), mismatch, item).watched, false);
    assert.equal(reconcileStatus(status(item), incoming, { ...item, partsComplete: false }).watched, false);
    assert.equal(reconcileStatus(status(item), incoming, { ...item, parts: [] }).watched, false);
    assert.equal(reconcileStatus(status(item), { ...status(item), watched: true }, item).watched, false);
});

test("completion sentinel can establish completion without a duration; zero duration cannot", () => {
    const { item, incoming } = completeStatus();
    incoming.parts["101"] = progress(null, null, 1500, true);
    assert.equal(reconcileStatus(status(item), incoming, item).watched, true);
    incoming.parts["101"] = progress(0, 0);
    assert.equal(reconcileStatus(status(item), incoming, item).watched, false);
});

test("reconciliation does not mutate inputs and rejects cross-item status", () => {
    const { item, incoming } = completeStatus();
    const previous = status(item);
    const copy = structuredClone({ previous, incoming, item });
    reconcileStatus(previous, incoming, item);
    assert.deepEqual({ previous, incoming, item }, copy);
    assert.throws(() => reconcileStatus({ ...previous, itemId: "other" }, incoming, item), /different item/);
    assert.throws(() => reconcileStatus(previous, { ...incoming, itemId: "other" }, item), /different item/);
});
