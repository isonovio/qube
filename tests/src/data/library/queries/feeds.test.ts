import assert from "node:assert/strict";
import { test } from "node:test";
import { createFeedStatus, feedKey } from "../../../../../src/data/models/feed.ts";
import { feedById, followedFeeds, sortedFeeds } from "../../../../../src/data/library/queries/feeds.ts";

function feed(integration: string, followed: boolean) {
    return Object.freeze({
        identity: { integration, id: "one" },
        metadata: { name: "Same", url: "https://example.com", thumbnailUrl: null },
        status: { ...createFeedStatus(), followed, cursor: { page: 2 } },
    });
}

test("feed queries preserve subtypes and source order, and match full identities", () => {
    const first = feed("a", true);
    const second = feed("b", false);
    const library = Object.freeze({ feeds: Object.freeze([second, first]) });
    assert.equal(feedById(library, feedKey(first.identity)), first);
    assert.equal(feedById(library, feedKey(second.identity)), second);
    assert.equal(feedById(library, "one"), null);
    assert.deepEqual(followedFeeds(library), [first]);
    assert.equal(followedFeeds(library)[0]!.status.cursor.page, 2);
    assert.deepEqual(sortedFeeds(library), [first, second]);
    assert.deepEqual(library.feeds, [second, first]);
});
