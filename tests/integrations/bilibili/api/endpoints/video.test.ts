import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchVideo, normalizeVideo } from "#integrations/bilibili/api/endpoints/video.ts";

import { videoResponse as fixture } from "#tests/integrations/bilibili/api/fixtures.ts";

test("video schema retains source names and tolerates unknown optional metadata", () => {
    const payload = fixture();
    const result = normalizeVideo(payload, "BV1Example");
    assert.equal(result.pubdate, 1700000000);
    assert.deepEqual(result.owner, { mid: 123, name: "Owner", face: null });
    assert.deepEqual(result.pages, payload.data.pages);
    assert.equal("ctime" in result, false);
    for (const pubdate of [0, -1, 8.64e12 + 1, "1700000000", null, undefined, Infinity]) {
        assert.equal(normalizeVideo({ ...payload, data: { ...payload.data, pubdate } }, "BV1Example").pubdate, null);
    }
    for (const duration of [-1, "60", undefined, Infinity]) {
        const pages = payload.data.pages.map((part) => ({ ...part, duration }));
        assert.ok(normalizeVideo({ ...payload, data: { ...payload.data, pages } }, "BV1Example").pages.every((part) => part.duration === null));
    }
    assert.deepEqual(payload, fixture());
});

test("collaborations require valid owner and staff details", () => {
    const payload = fixture();
    const result = normalizeVideo(
        {
            ...payload,
            data: {
                ...payload.data,
                rights: { is_cooperation: 1 },
                staff: [
                    { mid: 123, name: "Owner" },
                    { mid: 456, name: "Collaborator" },
                ],
            },
        },
        "BV1Example",
    );
    assert.deepEqual(
        result.staff?.map((creator) => creator.mid),
        [123, 456],
    );
    assert.throws(
        () =>
            normalizeVideo(
                {
                    ...payload,
                    data: {
                        ...payload.data,
                        rights: { is_cooperation: 1 },
                    },
                },
                "BV1Example",
            ),
        /did not return the creators/,
    );
    assert.throws(
        () =>
            normalizeVideo(
                {
                    ...payload,
                    data: {
                        ...payload.data,
                        staff: [{ mid: 0, name: "Invalid" }],
                    },
                },
                "BV1Example",
            ),
        /incomplete creator/,
    );
});

test("inconsistent metadata cannot masquerade as a complete part list", () => {
    assert.throws(() => normalizeVideo(fixture(), "BVother"), /different video/);
    const payload = fixture();
    payload.data.videos = 3;
    assert.throws(() => normalizeVideo(payload, "BV1Example"), /incomplete or inconsistent/);
    payload.data.videos = 2;
    payload.data.pages[0]!.cid = 101;
    assert.throws(() => normalizeVideo(payload, "BV1Example"), /incomplete or inconsistent/);
    payload.data.pages = [];
    assert.throws(() => normalizeVideo(payload, "BV1Example"), /did not return/);
    assert.throws(() => normalizeVideo({ code: -404 }, "BV1Example"), /unavailable/);
    assert.throws(() => normalizeVideo({ code: -101 }, "BV1Example"), /Sign in/);
    assert.throws(() => normalizeVideo(null, "BV1Example"), /Unexpected/);
});

test("video lookup makes one credentialed request and validates the response identity", async (context) => {
    const request = context.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(fixture())));
    await assert.rejects(fetchVideo("../bad"), /Invalid/);
    assert.equal(request.mock.callCount(), 0);
    const result = await fetchVideo("BV1Example");
    assert.equal(result.pages.length, 2);
    const call = request.mock.calls[0];
    assert.ok(call);
    assert.equal(call.arguments[0], "https://api.bilibili.com/x/web-interface/view?bvid=BV1Example");
    assert.equal(call.arguments[1]?.credentials, "include");
    assert.equal(request.mock.callCount(), 1);
    await assert.rejects(fetchVideo("BVother"), /different video/);
});

test("malformed required fields reject the whole video while optional fields remain tolerant", () => {
    const payload = fixture();
    const invalid = [
        { title: "   " },
        { owner: null },
        { owner: { mid: Number.MAX_SAFE_INTEGER + 1, name: "Owner" } },
        { owner: { mid: "123", name: "Owner" } },
        { staff: null },
        { staff: [{ mid: 123, name: " " }] },
        { videos: 1.5 },
        { pages: [{ cid: 101, page: 1, part: 123 }] },
        { pages: [{ cid: 101, page: 1.5, part: "Part" }] },
        { pages: [{ cid: "101", page: 1, part: "Part" }] },
    ];
    for (const fields of invalid) assert.throws(() => normalizeVideo({ ...payload, data: { ...payload.data, ...fields } }, "BV1Example"), /Bilibili/);
    for (const rights of [undefined, null, [], 1]) {
        assert.doesNotThrow(() => normalizeVideo({ ...payload, data: { ...payload.data, rights } }, "BV1Example"));
    }
    assert.equal(normalizeVideo({ ...payload, data: { ...payload.data, videos: 1, pages: [{ cid: 101, page: 1, part: "", duration: 0 }] } }, "BV1Example").pages[0]?.duration, 0);
});
