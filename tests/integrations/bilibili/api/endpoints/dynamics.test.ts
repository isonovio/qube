import assert from "node:assert/strict";
import { test } from "node:test";

import { fetchDynamics, normalizeDynamics } from "#integrations/bilibili/api/endpoints/dynamics.ts";

function entry(id: string, bvid: string = "BVexample") {
    return {
        id_str: id,
        type: "DYNAMIC_TYPE_AV",
        modules: {
            module_author: {
                mid: 10,
                name: "Creator",
                face: "//example.com/avatar",
                pub_ts: 100,
            },
            module_dynamic: {
                major: {
                    type: "MAJOR_TYPE_ARCHIVE",
                    archive: {
                        bvid,
                        title: "Video",
                        cover: "//example.com/cover",
                    },
                },
            },
        },
    };
}

test("dynamics validate direct uploads and skip reposts and other post types", () => {
    const collaborator = entry("2");
    collaborator.modules.module_author.mid = 20;
    const page = normalizeDynamics({
        code: 0,
        data: {
            has_more: false,
            items: [
                entry("1"),
                collaborator,
                {
                    id_str: "3",
                    type: "DYNAMIC_TYPE_FORWARD",
                    orig: entry("4", "BVrepost"),
                },
                { id_str: "5", type: "DYNAMIC_TYPE_WORD" },
            ],
        },
    });
    assert.deepEqual(page.ids, ["1", "2", "3", "5"]);
    assert.equal(page.videos.length, 2);
    assert.deepEqual(
        page.videos.map((video) => video.creator.mid),
        ["10", "20"],
    );
    assert.equal(page.videos[0]?.thumbnailUrl, "https://example.com/cover");
    assert.equal(page.videos[0]?.activityAt, 100000);
    assert.equal(page.nextOffset, null);
});

test("errors, malformed upload rows and unusable pagination fail without reporting an empty feed", () => {
    assert.throws(() => normalizeDynamics({ code: -101 }), /-101/);
    assert.throws(
        () =>
            normalizeDynamics({
                code: 0,
                data: { items: [], has_more: true, offset: "next" },
            }),
        /incomplete/,
    );
    const bad = entry("1");
    bad.modules.module_dynamic.major.archive.bvid = "";
    assert.throws(
        () =>
            normalizeDynamics({
                code: 0,
                data: { items: [bad], has_more: false },
            }),
        /metadata/,
    );
    assert.throws(
        () =>
            normalizeDynamics({
                code: 0,
                data: { items: [entry("1"), entry("1")], has_more: false },
            }),
        /repeated/,
    );
});

test("requests use the aggregate video feed and opaque offset, without requesting any creator", async (context) => {
    context.mock.method(globalThis, "fetch", async (input: string, options: RequestInit) => {
        const url = new URL(input);
        assert.equal(url.pathname, "/x/polymer/web-dynamic/v1/feed/all");
        assert.equal(url.searchParams.get("type"), "video");
        assert.equal(url.searchParams.get("offset"), "opaque/next");
        assert.equal(url.searchParams.has("host_mid"), false);
        assert.equal(options.credentials, "include");
        return Response.json({
            code: 0,
            data: { has_more: false, items: [] },
        });
    });
    assert.deepEqual(await fetchDynamics("opaque/next"), {
        ids: [],
        videos: [],
        nextOffset: null,
        latestActivityAt: null,
    });
});

test("page age uses the newest post, and unknown timestamps cannot establish coverage", () => {
    const old = entry("1");
    old.modules.module_author.pub_ts = 100;
    const recent = entry("2", "BVrecent");
    recent.modules.module_author.pub_ts = 200;
    const normalize = (items: unknown[]) =>
        normalizeDynamics({
            code: 0,
            data: { has_more: true, offset: "next", items },
        });
    assert.equal(normalize([old, recent]).latestActivityAt, 200000);
    assert.equal(normalize([old, { id_str: "3", type: "DYNAMIC_TYPE_WORD" }]).latestActivityAt, null);
    old.modules.module_author.pub_ts = -1;
    assert.equal(normalize([old]).videos[0]?.activityAt, null);
});

test("decimal string timestamps from the live API date videos and establish page coverage", () => {
    const row = entry("1270703900302770216", "BV1hFsL6REV7");
    const normalize = (pub_ts: unknown) =>
        normalizeDynamics({
            code: 0,
            data: {
                has_more: true,
                offset: "next",
                items: [
                    {
                        ...row,
                        modules: {
                            ...row.modules,
                            module_author: {
                                ...row.modules.module_author,
                                pub_ts,
                            },
                        },
                    },
                ],
            },
        });
    for (const timestamp of ["1794697207", 1794697207]) {
        const page = normalize(timestamp);
        assert.equal(page.videos[0]?.activityAt, 1794697207000);
        assert.equal(page.latestActivityAt, 1794697207000);
    }
    for (const timestamp of ["", " ", "0", "-1", "1.5", "1e3", "Infinity", "8640000000001", null, true]) {
        const page = normalize(timestamp);
        assert.equal(page.videos[0]?.activityAt, null);
        assert.equal(page.latestActivityAt, null);
    }
});

test("an upload without a cover or avatar is accepted with no thumbnails", () => {
    const bare = entry("1");
    Reflect.deleteProperty(bare.modules.module_author, "face");
    Reflect.deleteProperty(bare.modules.module_dynamic.major.archive, "cover");
    const page = normalizeDynamics({ code: 0, data: { has_more: false, items: [bare] } });
    assert.equal(page.videos[0]?.thumbnailUrl, null);
    assert.equal(page.videos[0]?.creator.thumbnailUrl, null);
});
