import assert from "node:assert/strict";
import { test } from "node:test";
import type { HistoryVideoUpdate } from "../../../../../../integrations/bilibili/data/models/history-video-update.ts";
import { videoIdentity } from "../../../../../../integrations/bilibili/data/models/video.ts";
import { reconcileHistoryVideo } from "../../../../../../integrations/bilibili/data/reconciliation/video/history.ts";
import { reconcileVideoMetadata } from "../../../../../../integrations/bilibili/data/reconciliation/video/metadata.ts";
import { snapshot, status } from "../../../fixtures.ts";
function incoming(): HistoryVideoUpdate {
    const source = snapshot(3000);
    source.metadata = { ...source.metadata, title: "Sparse history title", publishedAt: null, thumbnailUrl: "https://example.com/history.jpg" };
    source.parts = [];
    source.partsComplete = false;
    source.creatorsComplete = false;
    return {
        snapshot: source,
        status: {
            state: "unwatched",
            knownPartIds: [],
            playback: {
                parts: {
                    "101": {
                        completedAt: null,
                        latestPlayback: { viewedAt: 2000, positionSeconds: 12, durationSeconds: 60, completionReported: false },
                        reportedCompletedAt: null,
                    },
                },
                unattributed: null,
            },
        },
    };
}
test("sparse history only fills a missing thumbnail while retaining rich metadata and user state", () => {
    const metadata = reconcileVideoMetadata(null, snapshot());
    const previous = { identity: videoIdentity("BVexample"), metadata, status: { ...status(metadata), state: "watch_later" as const, custom: "retained" } };
    const update = incoming();
    const before = structuredClone({ previous, update });
    const next = reconcileHistoryVideo(previous, update);
    assert.deepEqual(next.metadata, { ...metadata, thumbnailUrl: update.snapshot.metadata.thumbnailUrl });
    assert.equal(next.status.state, "watch_later");
    assert.equal((next.status as typeof previous.status).custom, "retained");
    assert.equal(next.status.playback.parts["101"]?.latestPlayback?.positionSeconds, 12);
    assert.deepEqual({ previous, update }, before);
    const later = incoming();
    later.snapshot.metadata.thumbnailUrl = "https://example.com/replacement.jpg";
    assert.deepEqual(reconcileHistoryVideo(next, later).metadata, next.metadata);
});
test("history initializes missing records from source snapshots without inventing complete metadata", () => {
    const update = incoming();
    const record = reconcileHistoryVideo(null, update);
    assert.deepEqual(record.identity, videoIdentity("BVexample"));
    assert.equal(record.metadata.observation.firstSeenAt, 3000);
    assert.equal(record.metadata.observation.fetchedAt, 3000);
    assert.equal(record.metadata.observation.completeFetchedAt, null);
    assert.equal(record.metadata.parts.complete, false);
    assert.equal(record.status.state, "unwatched");
    assert.equal(record.status.playback.parts["101"]?.latestPlayback?.positionSeconds, 12);
});
