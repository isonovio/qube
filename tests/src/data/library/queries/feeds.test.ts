import assert from "node:assert/strict";
import { test } from "node:test";

import { feedByKey, followedFeeds } from "#src/data/library/queries/feeds.ts";
import { createFeedStatus, type FeedKey, feedKey } from "#src/data/models/feed.ts";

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
    assert.equal(feedByKey(library, feedKey(first.identity)), first);
    assert.equal(feedByKey(library, feedKey(second.identity)), second);
    assert.equal(feedByKey(library, "one" as FeedKey), null);
    assert.deepEqual(followedFeeds(library), [first]);
    assert.equal(followedFeeds(library)[0]!.status.cursor.page, 2);
    assert.deepEqual(library.feeds, [second, first]);
});
