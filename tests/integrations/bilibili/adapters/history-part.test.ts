import assert from "node:assert/strict";
import { test } from "node:test";
import {
    normalizeHistory,
    type HistoryRecord,
} from "../../../../integrations/bilibili/apis/history.ts";
import { compareHistoryPart } from "../../../../integrations/bilibili/adapters/history-part.ts";
import type { VideoMetadata } from "../../../../integrations/bilibili/apis/video.ts";

const metadata: VideoMetadata = {
    identifier: "BV1Example",
    title: "Example",
    thumbnailUrl: null,
    publishedAt: null,
    creators: [],
    parts: [
        { identifier: "101", page: 1, title: "First", durationSeconds: 60 },
        { identifier: "202", page: 2, title: "Second", durationSeconds: 120 },
    ],
};

function history(
    progress: unknown,
    duration: unknown,
    cid: unknown = 202,
): HistoryRecord {
    const page = normalizeHistory({
        code: 0,
        data: {
            list: [
                {
                    title: "Example",
                    history: {
                        business: "archive",
                        bvid: "BV1Example",
                        page: 2,
                        cid,
                    },
                    progress,
                    duration,
                },
            ],
        },
    });
    const record = page.records[0];
    assert.ok(record);
    return record;
}

test("history keeps playback evidence separate from completion and percentage", () => {
    const partial = history(30, 120);
    assert.equal(partial.contentId, "202");
    assert.equal(partial.positionSeconds, 30);
    assert.equal(partial.durationSeconds, 120);
    assert.equal(partial.completionReported, false);
    assert.equal(partial.progress, 0.25);
    const completed = history(-1, undefined);
    assert.equal(completed.completionReported, true);
    assert.equal(completed.positionSeconds, null);
    assert.equal(completed.durationSeconds, null);
    assert.equal(completed.progress, 1);
    const invalid = history(-2, -10, Number.MAX_SAFE_INTEGER + 1);
    assert.equal(invalid.contentId, null);
    assert.equal(invalid.positionSeconds, null);
    assert.equal(invalid.durationSeconds, null);
    assert.equal(invalid.completionReported, false);
    assert.equal(history(0, 0).durationSeconds, 0);
    assert.equal(history(0, 0).progress, null);
});

test("CID is authoritative and conflicts never fall back to a matching part number", () => {
    const record = history(30, 120);
    assert.equal(compareHistoryPart(record, metadata).status, "matched");
    assert.equal(compareHistoryPart(record, metadata).part?.identifier, "202");
    assert.equal(
        compareHistoryPart({ ...record, contentId: "999" }, metadata).status,
        "missing",
    );
    assert.equal(
        compareHistoryPart({ ...record, contentId: "101" }, metadata).status,
        "conflict",
    );
    assert.equal(
        compareHistoryPart({ ...record, identifier: "BVother" }, metadata)
            .status,
        "conflict",
    );
    assert.equal(
        compareHistoryPart({ ...record, contentId: null }, metadata).status,
        "number-only",
    );
    assert.equal(
        compareHistoryPart({ ...record, contentId: null, part: null }, metadata)
            .status,
        "missing",
    );
    assert.equal(
        compareHistoryPart({ ...record, part: null }, metadata).status,
        "matched",
    );
});

test("duration comparison distinguishes a matched part from a video-wide history duration", () => {
    assert.equal(
        compareHistoryPart(history(30, 120), metadata).durationMatches,
        true,
    );
    assert.equal(
        compareHistoryPart(history(30, 180), metadata).durationMatches,
        false,
    );
    assert.equal(
        compareHistoryPart(history(30, undefined), metadata).durationMatches,
        null,
    );
    assert.equal(
        compareHistoryPart(history(30, 120), {
            ...metadata,
            parts: metadata.parts.map((part) => ({
                ...part,
                durationSeconds: null,
            })),
        }).durationMatches,
        null,
    );
});
