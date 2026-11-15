import assert from "node:assert/strict";
import { test } from "node:test";
import {
    fetchVideo,
    normalizeVideo,
} from "../../../../integrations/bilibili/apis/video.ts";

function fixture() {
    return {
        code: 0,
        data: {
            bvid: "BV1Example",
            title: "Example",
            pubdate: 1700000000,
            ctime: 1600000000,
            owner: { mid: 123, name: "Owner" },
            videos: 2,
            pages: [
                { cid: 202, page: 2, part: "Second", duration: 120 },
                { cid: 101, page: 1, part: "First", duration: 60 },
            ],
        },
    };
}

test("metadata uses publication time and preserves separate part identities", () => {
    const result = normalizeVideo(fixture(), "BV1Example");
    assert.equal(result.publishedAt, 1700000000000);
    assert.deepEqual(result.creators, [
        { identifier: "123", name: "Owner", thumbnailUrl: null },
    ]);
    assert.deepEqual(result.parts, [
        { identifier: "101", page: 1, title: "First", durationSeconds: 60 },
        { identifier: "202", page: 2, title: "Second", durationSeconds: 120 },
    ]);
    const payload = fixture();
    payload.data.pubdate = 0;
    assert.equal(normalizeVideo(payload, "BV1Example").publishedAt, null);
});

test("collaborations include owner and staff once per creator", () => {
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
        result.creators.map((creator) => creator.identifier),
        ["123", "456"],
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
    assert.throws(
        () => normalizeVideo(fixture(), "BVother"),
        /different video/,
    );
    const payload = fixture();
    payload.data.videos = 3;
    assert.throws(
        () => normalizeVideo(payload, "BV1Example"),
        /incomplete or inconsistent/,
    );
    payload.data.videos = 2;
    payload.data.pages[0]!.cid = 101;
    assert.throws(
        () => normalizeVideo(payload, "BV1Example"),
        /incomplete or inconsistent/,
    );
    payload.data.pages = [];
    assert.throws(
        () => normalizeVideo(payload, "BV1Example"),
        /did not return/,
    );
    assert.throws(
        () => normalizeVideo({ code: -404 }, "BV1Example"),
        /unavailable/,
    );
    assert.throws(
        () => normalizeVideo({ code: -101 }, "BV1Example"),
        /Sign in/,
    );
    assert.throws(() => normalizeVideo(null, "BV1Example"), /Unexpected/);
});

test("video lookup makes one credentialed request and validates the response identity", async (context) => {
    const request = context.mock.method(
        globalThis,
        "fetch",
        async () => new Response(JSON.stringify(fixture())),
    );
    await assert.rejects(fetchVideo("../bad"), /Invalid/);
    assert.equal(request.mock.callCount(), 0);
    const result = await fetchVideo("BV1Example");
    assert.equal(result.parts.length, 2);
    const call = request.mock.calls[0];
    assert.ok(call);
    assert.equal(
        call.arguments[0],
        "https://api.bilibili.com/x/web-interface/view?bvid=BV1Example",
    );
    assert.equal(call.arguments[1]?.credentials, "include");
    assert.equal(request.mock.callCount(), 1);
    await assert.rejects(fetchVideo("BVother"), /different video/);
});
