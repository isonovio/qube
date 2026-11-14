import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeDynamics, fetchDynamics } from "../../../../integrations/bilibili/api/dynamics.ts";

function entry(id: string, bvid: string = "BVexample") {
    return { id_str: id, type: "DYNAMIC_TYPE_AV", modules: {
        module_author: { mid: 10, name: "Creator", face: "//example.com/avatar", pub_ts: 100 },
        module_dynamic: { major: { type: "MAJOR_TYPE_ARCHIVE", archive: { bvid, title: "Video", cover: "//example.com/cover" } } },
    } };
}

test("dynamics normalize direct uploads, deduplicate videos and skip reposts and other post types", () => {
    const collaborator = entry("2");
    collaborator.modules.module_author.mid = 20;
    const page = normalizeDynamics({ code: 0, data: { has_more: false, items: [
        entry("1"), collaborator, { id_str: "3", type: "DYNAMIC_TYPE_FORWARD", orig: entry("4", "BVrepost") },
        { id_str: "5", type: "DYNAMIC_TYPE_WORD" },
    ] } }, 1000);
    assert.deepEqual(page.ids, ["1", "2", "3", "5"]);
    assert.equal(page.videos.length, 1);
    assert.deepEqual(page.videos[0]?.creators.map((creator) => creator.mid), ["10", "20"]);
    assert.equal(page.videos[0]?.metadata.thumbnailUrl, "https://example.com/cover");
    assert.equal(page.videos[0]?.metadata.publishedAt, null);
    assert.equal(page.videos[0]?.partsComplete, false);
    assert.equal(page.nextOffset, null);
});

test("errors, malformed upload rows and unusable pagination fail without reporting an empty feed", () => {
    assert.throws(() => normalizeDynamics({ code: -101 }, 0), /-101/);
    assert.throws(() => normalizeDynamics({ code: 0, data: { items: [], has_more: true, offset: "next" } }, 0), /incomplete/);
    const bad = entry("1"); bad.modules.module_dynamic.major.archive.bvid = "";
    assert.throws(() => normalizeDynamics({ code: 0, data: { items: [bad], has_more: false } }, 0), /metadata/);
    assert.throws(() => normalizeDynamics({ code: 0, data: { items: [entry("1"), entry("1")], has_more: false } }, 0), /repeated/);
});

test("requests use the aggregate video feed and opaque offset, without requesting any creator", async (context) => {
    context.mock.method(globalThis, "fetch", async (input: string, options: RequestInit) => {
        const url = new URL(input);
        assert.equal(url.pathname, "/x/polymer/web-dynamic/v1/feed/all");
        assert.equal(url.searchParams.get("type"), "video");
        assert.equal(url.searchParams.get("offset"), "opaque/next");
        assert.equal(url.searchParams.has("host_mid"), false);
        assert.equal(options.credentials, "include");
        return Response.json({ code: 0, data: { has_more: false, items: [] } });
    });
    assert.deepEqual(await fetchDynamics("opaque/next"), { ids: [], videos: [], nextOffset: null });
});
