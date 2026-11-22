import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeFeedVideos } from "#integrations/bilibili/api/endpoints/feed-videos.ts";
function payload() {
    return {
        code: 0,
        data: {
            page: { pn: 1, ps: 30, count: 1 },
            list: {
                vlist: [
                    {
                        bvid: "BVexample",
                        title: "Video",
                        pic: "//i.example/test.jpg",
                        created: 100,
                    },
                ],
            },
        },
    };
}

test("upload rows validate publication time and thumbnail", () => {
    const page = normalizeFeedVideos(payload(), 1, 30);
    assert.equal(page.hasMore, false);
    assert.equal(page.videos[0]?.publishedAt, 100000);
    assert.equal(page.videos[0]?.thumbnailUrl, "https://i.example/test.jpg");
    assert.throws(() => normalizeFeedVideos({ code: -352 }, 1, 30), /-352/);
    const truncated = payload();
    truncated.data.page.count = 2;
    assert.throws(() => normalizeFeedVideos(truncated, 1, 30), /incomplete/);
    assert.throws(() => normalizeFeedVideos(payload(), 2, 30), /incomplete/);
    const invalid = payload();
    invalid.data.list.vlist[0]!.created = -1;
    assert.throws(() => normalizeFeedVideos(invalid, 1, 30), /invalid/);
});

test("an upload row without a picture is accepted with no thumbnail", () => {
    const bare = payload();
    Reflect.deleteProperty(bare.data.list.vlist[0]!, "pic");
    assert.equal(normalizeFeedVideos(bare, 1, 30).videos[0]?.thumbnailUrl, null);
});
