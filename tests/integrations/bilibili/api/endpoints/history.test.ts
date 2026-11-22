import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchHistoryPage, normalizeHistory } from "../../../../../integrations/bilibili/api/endpoints/history.ts";

test("history retains part identity, leaves publication unknown, and counts skipped rows", () => {
    const result = normalizeHistory({
        code: 0,
        data: {
            list: [
                {
                    title: "Example",
                    history: {
                        business: "archive",
                        bvid: "BV1Example",
                        page: 2,
                    },
                    author_name: "Creator",
                    author_mid: 123,
                    progress: -1,
                    view_at: 1700000000,
                },
                { history: { business: "live" } },
                {
                    title: "Invalid",
                    history: { business: "archive", bvid: "../bad" },
                },
                null,
            ],
        },
    });
    assert.deepEqual(result, {
        received: 4,
        unsupported: 1,
        invalid: 2,
        nextCursor: null,
        records: [
            {
                identifier: "BV1Example",
                title: "Example",
                thumbnailUrl: null,
                author: "Creator",
                authorId: "123",
                part: 2,
                contentId: null,
                positionSeconds: null,
                durationSeconds: null,
                completionReported: true,

                viewedAt: 1700000000000,
            },
        ],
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
    const request = context.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({ code: 0, data: { list: [] } })));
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
    request.mock.mockImplementation(async () => {
        throw new TypeError("Failed to fetch");
    });
    await assert.rejects(fetchHistoryPage(), /Could not reach/);
});

test("pagination keeps a cursor even when every row is unsupported", () => {
    const page = normalizeHistory({
        code: 0,
        data: {
            list: [{ history: { business: "live" } }],
            cursor: { max: 123, view_at: 1700000000, business: "live" },
        },
    });
    assert.deepEqual(page.nextCursor, {
        max: 123,
        viewAt: 1700000000,
        business: "live",
    });
    assert.equal(page.records.length, 0);
    for (const cursor of [undefined, {}, { max: -1 }, { max: 1, view_at: 1.5, business: "archive" }]) {
        assert.equal(normalizeHistory({ code: 0, data: { list: [null], cursor } }).nextCursor, null);
    }
    assert.equal(
        normalizeHistory({
            code: 0,
            data: {
                list: [],
                cursor: { max: 123, view_at: 1700000000, business: "live" },
            },
        }).nextCursor,
        null,
    );
});

test("next-page requests forward the server cursor with its business type", async (context) => {
    const mock = context.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({ code: 0, data: { list: [] } })));
    await fetchHistoryPage({ max: 123, viewAt: 1700000000, business: "live" });
    const url = new URL(String(mock.mock.calls[0]!.arguments[0]));
    assert.equal(url.searchParams.get("max"), "123");
    assert.equal(url.searchParams.get("view_at"), "1700000000");
    assert.equal(url.searchParams.get("business"), "live");
});

test("history retains covers without inventing publication dates", () => {
    const row = {
        title: "Video",
        history: { business: "archive", bvid: "BVtest" },
    };
    const result = normalizeHistory({
        code: 0,
        data: {
            list: [
                { ...row, cover: "http://i0.hdslb.com/cover.jpg" },
                { ...row, covers: ["//i0.hdslb.com/fallback.jpg"] },
                { ...row, cover: "javascript:invalid" },
            ],
        },
    });
    assert.deepEqual(
        result.records.map((record) => record.thumbnailUrl),
        ["https://i0.hdslb.com/cover.jpg", "https://i0.hdslb.com/fallback.jpg", null],
    );
    assert.ok(result.records.every((record) => !("publishedAt" in record) && !("progress" in record)));
});

test("history skips malformed rows while preserving valid rows with malformed optional fields", () => {
    const result = normalizeHistory({
        code: 0,
        data: {
            list: [
                { title: "Valid", history: { business: "archive", bvid: "BVvalid", cid: "bad" }, progress: "bad", duration: Infinity, view_at: null },
                { title: 123, history: { business: "archive", bvid: "BVbad" } },
                { history: { business: "live" } },
                null,
            ],
        },
    });
    assert.equal(result.received, 4);
    assert.equal(result.invalid, 2);
    assert.equal(result.unsupported, 1);
    assert.equal(result.records.length, 1);
    assert.equal(result.records[0]?.contentId, null);
    assert.equal(result.records[0]?.positionSeconds, null);
    assert.equal(result.records[0]?.durationSeconds, null);
    assert.equal(result.records[0]?.viewedAt, null);
});
