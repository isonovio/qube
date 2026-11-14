import assert from "node:assert/strict";
import { test } from "node:test";
import { parseHistoryBackup } from "../../../integrations/bilibili/history-backup.ts";

const row = { business: "archive", bvid: "BVexample", cid: 101, title: "Example", view_at: 100, progress: 12, duration: 60 };

test("backup merges event and summary rows without losing parts or replay evidence", () => {
    const backup = parseHistoryBackup(JSON.stringify({
        formatVersion: 2, history: [row], historyTombstones: [],
        historyEvents: [row, { ...row, cid: 202 }, { ...row, view_at: 90, progress: -1 }],
    }));
    assert.equal(backup.videos, 1);
    assert.equal(backup.records.length, 3);
    assert.equal(backup.duplicates, 1);
    assert.deepEqual(backup.records.map((record) => record.viewedAt), [100000, 100000, 90000]);
    assert.equal(backup.records[2]!.completionReported, true);
    assert.equal(backup.records[0]!.publishedAt, null);
});

test("backup skips unsupported content and malformed records and normalizes safe metadata", () => {
    const backup = parseHistoryBackup(JSON.stringify({
        formatVersion: 2, history: [], historyTombstones: [],
        historyEvents: [
            { ...row, cover: "http://i0.hdslb.com/cover.jpg", author_mid: 10, author_name: "Creator" },
            { business: "live" }, { ...row, view_at: null }, { ...row, bvid: "invalid" }, null,
        ],
    }));
    assert.equal(backup.unsupported, 1);
    assert.equal(backup.invalid, 3);
    assert.equal(backup.records[0]!.thumbnailUrl, "https://i0.hdslb.com/cover.jpg");
    assert.equal(backup.records[0]!.authorId, "10");
});

test("invalid documents, future formats and deletion markers fail before import", () => {
    for (const text of ["{", "null", "[]", JSON.stringify({ formatVersion: 3, history: [], historyEvents: [], historyTombstones: [] }),
        JSON.stringify({ formatVersion: 2, history: [], historyEvents: [], historyTombstones: [{}] })]) {
        assert.throws(() => parseHistoryBackup(text));
    }
});
