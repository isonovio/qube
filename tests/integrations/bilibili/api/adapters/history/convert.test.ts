import assert from "node:assert/strict";
import { test } from "node:test";
import { historyStatus } from "../../../../../../integrations/bilibili/api/adapters/history/convert.ts";
import type { HistoryRecord } from "../../../../../../integrations/bilibili/api/endpoints/history.ts";
import { reconcileVideoMetadata } from "../../../../../../integrations/bilibili/data/reconciliation/video/metadata.ts";
import { reconcileVideoStatus } from "../../../../../../integrations/bilibili/data/reconciliation/video/status.ts";
import { snapshot, status } from "../../../fixtures.ts";
const row: HistoryRecord = {
    identifier: "BVexample",
    title: "Ignored source title",
    author: null,
    authorId: null,
    part: 1,
    contentId: "101",
    viewedAt: 2000,
    positionSeconds: 60,
    durationSeconds: 60,
    completionReported: true,
    progress: 1,
    publishedAt: null,
};
test("history contributes typed playback fields without retaining rows or promoting unverified completion", () => {
    const item = reconcileVideoMetadata(null, snapshot());
    const previous = status(item);
    const complete = reconcileVideoStatus(previous, historyStatus(row), item);
    assert.equal(complete.state, "unwatched");
    assert.equal(complete.playback.parts["101"]!.completedAt, null);
    assert.equal(complete.playback.parts["101"]!.reportedCompletedAt, 2000);
    assert.equal("history" in complete, false);
    assert.equal("title" in complete.playback.parts["101"]!.latestPlayback!, false);
    const replay = reconcileVideoStatus(
        complete,
        historyStatus({
            ...row,
            viewedAt: 3000,
            positionSeconds: 5,
            completionReported: false,
        }),
        item,
    );
    assert.equal(replay.playback.parts["101"]!.latestPlayback!.positionSeconds, 5);
    assert.equal(replay.playback.parts["101"]!.reportedCompletedAt, 2000);
    assert.deepEqual(reconcileVideoStatus(replay, historyStatus(row), item), replay);
    assert.deepEqual(
        reconcileVideoStatus(
            replay,
            historyStatus({
                ...row,
                viewedAt: 3000,
                positionSeconds: 5,
                completionReported: false,
            }),
            item,
        ),
        replay,
    );
});
test("missing CID remains unattributed and missing viewing time cannot fabricate progress", () => {
    assert.equal(historyStatus({ ...row, contentId: null }).playback.unattributed!.reportedPart, 1);
    assert.deepEqual(historyStatus({ ...row, viewedAt: null }).playback.parts, {});
});
