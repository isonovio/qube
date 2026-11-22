import assert from "node:assert/strict";
import { test } from "node:test";
import { followedFeedPage } from "../../../../../../integrations/bilibili/api/adapters/followings/page.ts";

test("followed-feed conversion creates domain identities and thumbnails without hiding duplicate rows", () => {
    const source = {
        total: 10,
        list: [
            { mid: 123, uname: "Creator", face: "//example.com/avatar.jpg" },
            { mid: 123, uname: "Repeated", face: "http://example.com/other.jpg" },
            { mid: 456, uname: "Other", face: "javascript:invalid" },
            { mid: 789, uname: "Missing avatar", face: null },
        ],
    };
    const original = structuredClone(source);
    const result = followedFeedPage(source);
    assert.equal(result.total, 10);
    assert.deepEqual(result.feeds[0], {
        identity: { integration: "bilibili", id: "123" },
        metadata: { name: "Creator", url: "https://space.bilibili.com/123", thumbnailUrl: "https://example.com/avatar.jpg" },
    });
    assert.deepEqual(
        result.feeds.map((feed) => feed.identity.id),
        ["123", "123", "456", "789"],
    );
    assert.deepEqual(
        result.feeds.map((feed) => feed.metadata.thumbnailUrl),
        ["https://example.com/avatar.jpg", "https://example.com/other.jpg", null, null],
    );
    assert.deepEqual(source, original);
    assert.deepEqual(followedFeedPage({ total: 0, list: [] }), { total: 0, feeds: [] });
});
