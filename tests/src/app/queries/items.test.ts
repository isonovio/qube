import assert from "node:assert/strict";
import { test } from "node:test";

import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import { followedFeedsFilter, searchFilter } from "#src/app/queries/items.ts";
import { selectedItemsFilter } from "#src/app/queries/items.ts";
import { byStatusFilter } from "#src/app/queries/items.ts";
import { filterItems, sortItems } from "#src/app/queries/items.ts";
import { countStatuses } from "#src/data/library/queries/items.ts";
import { createFeedStatus, feedKey } from "#src/data/models/feed.ts";
import { itemKey } from "#src/data/models/item.ts";

function item(id: string, title: string, state: ItemView["status"]["state"], feed: string, time: number): ItemView {
    return {
        identity: { integration: "example", id },
        metadata: { title, url: "", thumbnailUrl: null, publishedAt: time },
        status: { state },
        feeds: [{ key: feedKey({ integration: "example", id: feed }), name: feed }],
        sortTime: time,
        playback: { segments: [], watched: null, total: null },
    };
}

function feed(id: string, followed: boolean): FeedView {
    return {
        identity: { integration: "example", id },
        metadata: { name: id, url: "", thumbnailUrl: null },
        status: { ...createFeedStatus(), followed, itemsLoadState: "not_started" },
    };
}

test("scope and search determine counts before status; selection narrows action targets only", () => {
    const records = [
        item("a", "Science [1]", "unwatched", "followed", 1),
        item("b", "Science [1]", "watched", "followed", 2),
        item("c", "Science [1]", "unwatched", "outside", 3),
        item("d", "Science [2]", "unwatched", "followed", 4),
    ];
    const matches = filterItems(records, followedFeedsFilter([feed("followed", true), feed("outside", false)]), searchFilter("[1]"));
    assert.deepEqual(countStatuses({ items: matches }), { all: 2, unwatched: 1, watched: 1, watch_later: 0, ignored: 0 });
    const visible = filterItems(matches, byStatusFilter("unwatched"));
    const selected = filterItems(visible, selectedItemsFilter(new Set(records.map((record) => itemKey(record.identity)))));
    assert.deepEqual(selected, [records[0]]);
    assert.deepEqual(visible, [records[0]]);
    assert.deepEqual(filterItems(matches, byStatusFilter("all")), matches);
});

test("search is case-sensitive literal substring matching, with empty search accepting every title", () => {
    const records = [item("a", "Hello [world]", "unwatched", "feed", 1), item("b", "hello world", "unwatched", "feed", 2)];
    assert.deepEqual(filterItems(records, searchFilter("[world]")), [records[0]]);
    assert.deepEqual(filterItems(records, searchFilter("hello")), [records[1]]);
    assert.deepEqual(filterItems(records, searchFilter(".*")), []);
    assert.deepEqual(filterItems(records, searchFilter("")), records);
});

test("filtering preserves input order and sorting is an explicit nonmutating step", () => {
    const older = item("a", "Old", "unwatched", "feed", 1);
    const newer = item("b", "New", "unwatched", "feed", 2);
    const records = [older, newer];
    const filtered = filterItems(records, byStatusFilter("unwatched"));
    assert.deepEqual(filtered, [older, newer]);
    assert.deepEqual(sortItems(filtered), [newer, older]);
    assert.deepEqual(filtered, records);
    assert.deepEqual(filterItems(records, selectedItemsFilter(new Set())), []);
});
