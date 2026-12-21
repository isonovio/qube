import assert from "node:assert/strict";
import { test } from "node:test";

import { feedVideoPage } from "#integrations/bilibili/api/adapters/feed-videos/page.ts";
import { bilibiliUp, createUploadsStatus } from "#integrations/bilibili/data/models/feed.ts";
test("upload adapter supplies feed identity and partial inventory while preserving pagination", () => {
    const feed = bilibiliUp("10", "Creator");
    const page = feedVideoPage(
        {
            videos: [
                {
                    bvid: "BVexample",
                    title: "Video",
                    thumbnailUrl: null,
                    publishedAt: 100,
                },
            ],
            page: 2,
            pageSize: 50,
            total: 51,
            hasMore: false,
        },
        feed,
        200,
    );
    assert.equal(page.page, 2);
    assert.equal(page.pageSize, 50);
    assert.equal(page.total, 51);
    assert.equal(page.hasMore, false);
    assert.deepEqual(page.videos[0]?.creators, [feed]);
    assert.equal(page.videos[0]?.partsComplete, false);
    assert.equal(page.videos[0]?.metadata.publishedAt, 100);
    assert.equal(page.videos[0]?.fetchedAt, 200);
});

test("a saved feed record contributes only its identity and metadata as the creator", () => {
    const creator = bilibiliUp("10", "Creator");
    const feed = { ...creator, status: { followed: true, priority: null, categoryId: null, metadataFetchedAt: null, uploads: createUploadsStatus() } };
    const page = feedVideoPage(
        { videos: [{ bvid: "BVexample", title: "Video", thumbnailUrl: null, publishedAt: 100 }], page: 1, pageSize: 50, total: 1, hasMore: false },
        feed,
        200,
    );
    assert.deepEqual(page.videos[0]?.creators, [creator]);
});
