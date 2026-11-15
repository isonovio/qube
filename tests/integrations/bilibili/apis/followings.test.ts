import assert from "node:assert/strict";
import { test } from "node:test";
import {
    fetchFollowings,
    normalizeFollowings,
} from "../../../../integrations/bilibili/apis/followings.ts";

test("followings normalize creator metadata and reject incomplete responses", () => {
    const result = normalizeFollowings({
        code: 0,
        data: {
            total: 1,
            list: [
                {
                    mid: 123,
                    uname: "Creator",
                    face: "//i0.hdslb.com/avatar.jpg",
                },
            ],
        },
    });
    assert.equal(result.feeds[0]!.mid, "123");
    assert.equal(
        result.feeds[0]!.thumbnailUrl,
        "https://i0.hdslb.com/avatar.jpg",
    );
    assert.deepEqual(
        normalizeFollowings({ code: 0, data: { total: 0, list: [] } }),
        { total: 0, feeds: [] },
    );
    for (const data of [
        { total: 0, list: null },
        { list: [] },
        { total: 1, list: [{ mid: 0, uname: "bad" }] },
        { total: 1, list: [{ mid: 1, uname: "" }] },
    ]) {
        assert.throws(() => normalizeFollowings({ code: 0, data }));
    }
    assert.throws(() => normalizeFollowings({ code: -101 }), /Sign in/);
    assert.throws(() => normalizeFollowings({ code: -412 }), /-412/);
});

test("followings requests use the verified account and page with browser credentials", async (context) => {
    const mock = context.mock.method(
        globalThis,
        "fetch",
        async () =>
            new Response(
                JSON.stringify({ code: 0, data: { list: [], total: 0 } }),
            ),
    );
    await fetchFollowings("123", 2);
    const [input, options] = mock.mock.calls[0]!.arguments;
    const url = new URL(String(input));
    assert.equal(url.pathname, "/x/relation/followings");
    assert.equal(url.searchParams.get("vmid"), "123");
    assert.equal(url.searchParams.get("pn"), "2");
    assert.equal(url.searchParams.get("ps"), "50");
    assert.equal(options?.credentials, "include");
});
