import assert from "node:assert/strict";
import { test } from "node:test";
import type { ItemView } from "../../../../../../src/app/contracts/library.ts";
import { itemKey } from "../../../../../../src/data/models/item.ts";
import { countStatuses } from "../../../../../../src/data/library/queries/items.ts";
import { filterItems, sortItems } from "../../../../../../src/app/services/library/queries/items.ts";
import { fromFeedIds } from "../../../../../../src/app/services/library/filters/feeds.ts";
import { searchFilter } from "../../../../../../src/app/services/library/filters/search.ts";
import { byStatusFilter } from "../../../../../../src/app/services/library/filters/status.ts";
import { selectedItemsFilter } from "../../../../../../src/app/services/library/filters/selected.ts";

function item(id: string, title: string, state: ItemView["status"]["state"], feed: string, time: number): ItemView {
    return {
        identity: { integration: "example", id },
        metadata: { title, url: "", thumbnailUrl: null, publishedAt: time, parts: () => [] },
        status: { state, parts: () => [] },
        feeds: [{ id: feed, name: feed }],
        sortTime: time,
        duration: () => null,
    };
}

test("scope and search determine counts before status; selection narrows action targets only", () => {
    const records = [
        item("a", "Science [1]", "unwatched", "followed", 1),
        item("b", "Science [1]", "watched", "followed", 2),
        item("c", "Science [1]", "unwatched", "outside", 3),
        item("d", "Science [2]", "unwatched", "followed", 4),
    ];
    const matches = filterItems(records, fromFeedIds(new Set(["followed"])), searchFilter("[1]"));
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
