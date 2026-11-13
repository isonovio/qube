import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeFeedVideos } from "../../../../integrations/bilibili/api/feed-videos.ts";
import { bilibiliUp } from "../../../../integrations/bilibili/models/feed.ts";

const feed = bilibiliUp("10", "Creator");
function payload() {
    return { code: 0, data: { page: { pn: 1, ps: 30, count: 1 }, list: {
        vlist: [{ bvid: "BVexample", title: "Video", pic: "//i.example/test.jpg", created: 100 }],
    } } };
}

test("upload rows become partial metadata with publication time and feed membership", () => {
    const page = normalizeFeedVideos(payload(), feed, 1, 200000);
    assert.equal(page.hasMore, false);
    assert.equal(page.videos[0]?.metadata.publishedAt, 100000);
    assert.equal(page.videos[0]?.metadata.thumbnailUrl, "https://i.example/test.jpg");
    assert.deepEqual(page.videos[0]?.creators, [feed]);
    assert.equal(page.videos[0]?.partsComplete, false);
    assert.throws(() => normalizeFeedVideos({ code: -352 }, feed, 1, 0), /-352/);
    const truncated = payload();
    truncated.data.page.count = 2;
    assert.throws(() => normalizeFeedVideos(truncated, feed, 1, 0), /incomplete/);
    assert.throws(() => normalizeFeedVideos(payload(), feed, 2, 0), /incomplete/);
    const invalid = payload();
    invalid.data.list.vlist[0]!.created = -1;
    assert.throws(() => normalizeFeedVideos(invalid, feed, 1, 0), /invalid/);
});
