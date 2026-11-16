import assert from "node:assert/strict";
import { test } from "node:test";
import { orderFeeds, groupFeeds } from "../../../../../../src/app/services/library/queries/feeds.ts";
import type { FeedView } from "../../../../../../src/app/contracts/library.ts";

function feed(integration: string, id: string, name: string): FeedView {
    return {
        identity: { integration, id },
        metadata: { name, url: "", thumbnailUrl: null },
        status: { followed: true, priority: 1, categoryId: null, metadataFetchedAt: null, itemsLoadState: "unsupported" },
    };
}

test("feed ordering is platform then name then identity, without mutating the input", () => {
    const feeds = [feed("youtube", "1", "Alpha"), feed("bilibili", "2", "Beta"), feed("bilibili", "3", "Alpha"), feed("bilibili", "1", "Alpha")];
    const original = [...feeds];
    const ordered = [feeds[3], feeds[2], feeds[1], feeds[0]];
    assert.deepEqual(orderFeeds(feeds), ordered);
    assert.deepEqual(groupFeeds(feeds)[0]?.feeds, ordered);
    assert.deepEqual(feeds, original);
});
