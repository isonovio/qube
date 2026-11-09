import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchHistoryPage, normalizeHistory, normalizeProgress } from "../../../../integrations/bilibili/api/history.ts";

test("progress requires valid evidence and never rounds partial viewing to completion", () => {
    assert.equal(normalizeProgress(-1, undefined), 1);
    assert.equal(normalizeProgress(0, 100), 0);
    assert.equal(normalizeProgress(99.9, 100), 99.9 / 100);
    assert.equal(normalizeProgress(100, 100), 1);
    for (const [position, duration] of [[undefined, 100], [5, 0], [5, undefined], [-2, 100], [101, 100], [NaN, 100]]) {
        assert.equal(normalizeProgress(position, duration), null);
    }
});

test("history retains part identity, leaves publication unknown, and counts skipped rows", () => {
    const result = normalizeHistory({ code: 0, data: { list: [
        { title: "Example", history: { business: "archive", bvid: "BV1Example", page: 2 },
            author_name: "Creator", author_mid: 123, progress: -1, view_at: 1700000000 },
        { history: { business: "live" } },
        { title: "Invalid", history: { business: "archive", bvid: "../bad" } },
        null,
    ] } });
    assert.deepEqual(result, {
        received: 4, unsupported: 1, invalid: 2,
        records: [{ identifier: "BV1Example", title: "Example", author: "Creator", authorId: "123",
            part: 2, contentId: null, positionSeconds: null, durationSeconds: null, completionReported: true, progress: 1, viewedAt: 1700000000000, publishedAt: null }],
    });
});

test("empty history is distinct from authentication and malformed-response errors", () => {
    assert.equal(normalizeHistory({ code: 0, data: { list: [] } }).received, 0);
    assert.throws(() => normalizeHistory({ code: -101 }), /Sign in/);
    assert.throws(() => normalizeHistory({ code: -412 }), /-412/);
    assert.throws(() => normalizeHistory({ code: 0, data: {} }), /invalid history list/);
    assert.throws(() => normalizeHistory(null), /Unexpected/);
});

test("fetch makes one credentialed request and reports transport failures", async (context) => {
    const request = context.mock.method(globalThis, "fetch", async () =>
        new Response(JSON.stringify({ code: 0, data: { list: [] } })));
    await fetchHistoryPage();
    assert.equal(request.mock.callCount(), 1);
    const call = request.mock.calls[0];
    assert.ok(call);
    const [url, options] = call.arguments;
    assert.equal(String(url), "https://api.bilibili.com/x/web-interface/history/cursor?max=0&view_at=0&type=all&ps=30");
    assert.equal(options?.credentials, "include");
    request.mock.mockImplementation(async () => new Response("", { status: 403 }));
    await assert.rejects(fetchHistoryPage(), /HTTP 403/);
    request.mock.mockImplementation(async () => new Response("<html>"));
    await assert.rejects(fetchHistoryPage(), /unreadable/);
    request.mock.mockImplementation(async () => { throw new TypeError("Failed to fetch"); });
    await assert.rejects(fetchHistoryPage(), /Could not reach/);
});
