import assert from "node:assert/strict";
import { test } from "node:test";

import { feedKey } from "#src/data/models/feed.ts";
import { createFeedStatus } from "#src/data/models/feed.ts";
import { videoSnapshot } from "#integrations/bilibili/api/adapters/video/convert.ts";
import { normalizeVideo } from "#integrations/bilibili/api/endpoints/video.ts";
import { bilibiliUp } from "#integrations/bilibili/data/models/feed.ts";
import { reconcileVideoMetadata } from "#integrations/bilibili/data/reconciliation/video/metadata.ts";
import { snapshot } from "#tests/integrations/bilibili/fixtures.ts";
test("new parts retain the video's publication and original discovery times", () => {
    const first = reconcileVideoMetadata(null, snapshot());
    const next = snapshot(2000);
    next.parts.push({
        position: 3,
        title: "Added",
        durationSeconds: 30,
        cid: "303",
    });
    const result = reconcileVideoMetadata(first, next);
    assert.equal(result.publishedAt, 500);
    assert.equal(result.observation.firstSeenAt, 1000);
    assert.equal(result.parts.entries[2]!.observation.firstSeenAt, 2000);
    assert.equal(first.parts.entries.length, 2);
});
test("renaming and reordering keep CID identity; replacement retains the old part inactive", () => {
    const first = reconcileVideoMetadata(null, snapshot());
    const next = snapshot(2000);
    next.parts = [
        { ...next.parts[1]!, position: 1, title: "Renamed" },
        { ...next.parts[0]!, position: 2 },
    ];
    const reordered = reconcileVideoMetadata(first, next);
    assert.equal(reordered.parts.entries.find((part) => part.cid === "101")?.position, 2);
    assert.equal(reordered.parts.entries.find((part) => part.cid === "202")?.title, "Renamed");
    next.parts[0]!.cid = "303";
    next.fetchedAt = 3000;
    const replaced = reconcileVideoMetadata(reordered, next);
    assert.equal(replaced.parts.entries.find((part) => part.cid === "202")?.observation.active, false);
    assert.equal(replaced.parts.entries.find((part) => part.cid === "303")?.observation.firstSeenAt, 3000);
});
test("only complete snapshots retire missing parts; returning CIDs retain their lifecycle", () => {
    const first = reconcileVideoMetadata(null, snapshot());
    const next = snapshot(2000);
    next.parts = [next.parts[0]!];
    next.partsComplete = false;
    assert.equal(reconcileVideoMetadata(first, next).parts.entries.filter((part) => part.observation.active).length, 2);
    next.partsComplete = true;
    const retired = reconcileVideoMetadata(first, next);
    assert.equal(retired.parts.entries[1]!.observation.active, false);
    assert.equal(retired.parts.entries[1]!.observation.lastSeenAt, 1000);
    const restored = reconcileVideoMetadata(retired, snapshot(3000));
    assert.equal(restored.parts.entries[1]!.observation.firstSeenAt, 1000);
    assert.equal(restored.parts.entries[1]!.observation.active, true);
});
test("duration changes retain a stable edit marker and unknown values do not erase known metadata", () => {
    const first = reconcileVideoMetadata(null, snapshot());
    const before = structuredClone(first);
    const next = snapshot(2000);
    next.parts[0]!.durationSeconds = 80;
    const changed = reconcileVideoMetadata(first, next);
    assert.equal(changed.parts.entries[0]!.observation.contentChangedAt, 2000);
    const repeated = reconcileVideoMetadata(changed, { ...next, fetchedAt: 3000 });
    assert.equal(repeated.parts.entries[0]!.observation.contentChangedAt, 2000);
    next.parts[0]!.durationSeconds = null;
    next.metadata.publishedAt = null;
    const unknown = reconcileVideoMetadata(repeated, { ...next, fetchedAt: 4000 });
    assert.equal(unknown.parts.entries[0]?.durationSeconds, 80);
    assert.equal(unknown.publishedAt, 500);
    assert.deepEqual(first, before);
});
test("creator refresh deduplicates relationships without modifying feed preferences", () => {
    const first = reconcileVideoMetadata(null, snapshot());
    const feedState = createFeedStatus();
    assert.equal(feedState.followed, false);
    feedState.priority = 1;
    feedState.categoryId = "coding";
    const before = structuredClone(feedState);
    const next = snapshot(2000);
    next.metadata.title = "Updated title";
    next.creators = [bilibiliUp("20", "New"), bilibiliUp("20", "New")];
    next.creatorsComplete = false;
    assert.equal(reconcileVideoMetadata(first, next).creators.length, 2);
    next.creatorsComplete = true;
    const result = reconcileVideoMetadata(first, next);
    assert.equal(result.title, "Updated title");
    assert.deepEqual(
        result.creators.map((creator) => feedKey(creator.identity)),
        ['["bilibili","20"]'],
    );
    assert.deepEqual(feedState, before);
});
test("stale or malformed snapshots cannot roll back or retire metadata", () => {
    const first = reconcileVideoMetadata(null, snapshot(2000));
    const before = structuredClone(first);
    assert.strictEqual(reconcileVideoMetadata(first, snapshot(1000)), first);
    assert.strictEqual(reconcileVideoMetadata(first, snapshot(2000)), first);
    assert.throws(
        () =>
            reconcileVideoMetadata(first, {
                ...snapshot(3000),
                bvid: "",
            }),
        /identity/,
    );
    assert.throws(() => reconcileVideoMetadata(first, { ...snapshot(3000), parts: [] }), /at least one part/);
    assert.throws(() => reconcileVideoMetadata(first, { ...snapshot(3000), creators: [] }), /at least one creator/);
    const duplicate = snapshot(3000);
    duplicate.parts[1]!.cid = "101";
    assert.throws(() => reconcileVideoMetadata(first, duplicate), /duplicate part/);
    const invalid = snapshot(3000);
    invalid.parts[0]!.position = 3;
    assert.throws(() => reconcileVideoMetadata(first, invalid), /consecutive/);
    assert.throws(() => reconcileVideoMetadata(first, { ...snapshot(3000), fetchedAt: NaN }), /timestamp/);
    assert.deepEqual(first, before);
});
test("tagged item metadata retains integration fields through serialization", () => {
    const metadata = normalizeVideo(
        {
            code: 0,
            data: {
                bvid: "BVexample",
                title: "Current title",
                pic: "//images.example/cover.jpg",
                pubdate: 1700000000,
                owner: {
                    mid: 10,
                    name: "Creator",
                    face: "https://images.example/avatar.jpg",
                },
                videos: 1,
                pages: [{ cid: 101, page: 1, part: "First", duration: 60 }],
            },
        },
        "BVexample",
    );
    const item = reconcileVideoMetadata(null, videoSnapshot(metadata, 1700001000000));
    assert.equal(item.thumbnailUrl, "https://images.example/cover.jpg");
    assert.equal(item.creators[0]?.metadata.thumbnailUrl, "https://images.example/avatar.jpg");
    assert.deepEqual(JSON.parse(JSON.stringify(item)), item);
    assert.equal("watched" in item, false);
    assert.equal(feedKey(bilibiliUp("10", "Creator").identity), JSON.stringify(["bilibili", "10"]));
});
test("dynamic activity time survives full details without replacing publication time", () => {
    const partial = {
        ...snapshot(),
        activityAt: 3000,
        parts: [],
        partsComplete: false,
        metadata: { ...snapshot().metadata, publishedAt: null },
    };
    const first = reconcileVideoMetadata(null, partial);
    assert.equal(first.activityAt, 3000);
    assert.equal(first.publishedAt, null);
    const detailed = reconcileVideoMetadata(first, snapshot(4000));
    assert.equal(detailed.activityAt, 3000);
    assert.equal(detailed.publishedAt, 500);
});
test("partial metadata does not renew the full-detail freshness timestamp", () => {
    const original = reconcileVideoMetadata(null, snapshot(1000));
    const partial = reconcileVideoMetadata(original, {
        ...snapshot(2000),
        parts: [],
        partsComplete: false,
        creatorsComplete: false,
    });
    assert.equal(partial.observation.completeFetchedAt, 1000);
    assert.equal(partial.observation.fetchedAt, 2000);
    assert.equal(reconcileVideoMetadata(partial, snapshot(3000)).observation.completeFetchedAt, 3000);
});
test("a creator is stored as its identity and metadata only", () => {
    const creator = bilibiliUp("10", "Creator");
    const feed = { ...creator, status: { ...createFeedStatus(), followed: true, uploads: { seenIds: ["video"] } } };
    const stored = reconcileVideoMetadata(null, { ...snapshot(), creators: [feed] });
    assert.deepEqual(stored.creators, [creator]);
});
