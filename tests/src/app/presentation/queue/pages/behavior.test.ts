import { byStatusFilter } from "../../../../../../src/app/services/library/filters/status.ts";
import type { StatusChoice } from "../../../../../../src/app/presentation/filters/choices.ts";
import { countStatuses } from "../../../../../../src/data/library/queries/items.ts";
import { feedKey } from "../../../../../../src/data/models/feed.ts";
import { filterItems as applyFilters, sortItems } from "../../../../../../src/app/services/library/queries/items.ts";
import type { ItemView } from "../../../../../../src/app/contracts/library.ts";
import type { QueuePage } from "../../../../../../src/app/contracts/queue-page.ts";

import { allPage } from "../../../../../../src/app/presentation/queue/pages/all.ts";
import { feedPage } from "../../../../../../src/app/presentation/queue/pages/feed.ts";
import { priorityPage } from "../../../../../../src/app/presentation/queue/pages/priority.ts";
import { categoryPage } from "../../../../../../src/app/presentation/queue/pages/category.ts";

function filterItems(items: ItemView[], feeds: AppFeedRecord[], filter: QueuePage, status: StatusChoice): ItemView[] {
    const categories = [...new Set(feeds.map((feed) => feed.status.categoryId))].filter((id) => id !== null).map((id) => ({ id, name: id }));
    const scope = filter.resolve({ feeds, categories })?.filter;
    return scope ? sortItems(applyFilters(items, scope, byStatusFilter(status))) : [];
}
function videoTime(record: ItemView): number | null {
    return record.sortTime;
}
import assert from "node:assert/strict";
import { test } from "node:test";
import { countUnwatched } from "../../../../../../src/app/services/library/queries/counts.ts";
import { groupFeeds } from "../../../../../../src/app/services/library/queries/feeds.ts";
import { priorities } from "../../../../../../src/app/presentation/filters/choices.ts";
import type { FeedView } from "../../../../../../src/app/contracts/library.ts";
type AppFeedRecord = FeedView;
import { bilibiliUp } from "../../../../../../integrations/bilibili/data/models/feed.ts";

function feed(id: string, priority: number | null, name: string = id): AppFeedRecord {
    const creator = bilibiliUp(id, name);
    return {
        identity: { integration: "bilibili", id },
        metadata: creator.metadata,
        status: {
            metadataFetchedAt: null,
            itemsLoadState: "not_started",
            priority,
            followed: true,
            categoryId: null,
        },
    };
}

function item(id: string, creators: AppFeedRecord[], publishedAt: number | null = 100): ItemView {
    const view = {
        identity: { integration: "example", id },
        metadata: { title: "Video", url: "https://example.com", thumbnailUrl: null, publishedAt, parts: () => [] },
        status: { state: "unwatched" as const, parts: () => [] },
        feeds: creators.map((feed) => ({ id: feedKey(feed.identity), name: feed.metadata.name })),
        sortTime: publishedAt,
        duration: () => null,
    };
    return view;
}

test("priority filters match exactly and collaborations appear once", () => {
    const first = feed("1", 1);
    const second = feed("2", 2);
    const collaboration = item("both", [first, second]);
    const items = [item("first", [first]), item("second", [second]), collaboration];
    assert.deepEqual(
        filterItems(items, [first, second], priorityPage(2), "all").map(({ identity }) => identity.id),
        ["both", "second"],
    );
    assert.equal(filterItems(items, [first, second], feedPage(feedKey(first.identity)), "all").length, 2);
});

test("unwatched includes only unlabeled items; all includes every state", () => {
    const creator = feed("1", 1);
    const records = [item("new", [creator]), item("watched", [creator]), item("ignored", [creator]), item("later", [creator])];
    records[1]!.status.state = "watched";
    records[2]!.status.state = "ignored";
    records[3]!.status.state = "watch_later";
    assert.deepEqual(
        filterItems(records, [creator], allPage(), "unwatched").map(({ identity }) => identity.id),
        ["new"],
    );
    assert.equal(filterItems(records, [creator], allPage(), "all").length, 4);
    assert.deepEqual(
        filterItems(records, [creator], allPage(), "watch_later").map(({ identity }) => identity.id),
        ["later"],
    );
    assert.equal(filterItems(records, [creator], allPage(), "watched").length, 1);
});

test("sidebar groups followed feeds by priority and name, including unassigned", () => {
    const feeds = [feed("b", 2, "Beta"), feed("a", 2, "Alpha"), feed("u", null), feed("one", 1), feed("unused", 1)];
    feeds[4]!.status.followed = false;
    const groups = groupFeeds(feeds);
    assert.deepEqual(
        groups.map((group) => group.priority),
        [1, 2, null],
    );
    assert.deepEqual(
        groups[1]!.feeds.map((feed) => feed.metadata.name),
        ["Alpha", "Beta"],
    );
    assert.equal(groups.flatMap((group) => group.feeds).length, 4);
});

test("items sort by their supplied ordering time with unknown times last", () => {
    const creator = feed("1", 1);
    const older = item("older", [creator], 100);
    const newer = item("newer", [creator], 200);
    const unknown = item("unknown", [creator], null);
    assert.equal(videoTime(older), 100);
    older.sortTime = 300;
    assert.deepEqual(
        filterItems([unknown, newer, older], [creator], allPage(), "all").map(({ identity }) => identity.id),
        ["older", "newer", "unknown"],
    );
});

test("status counts include watch later and reflect the selected feed", () => {
    const first = feed("1", 1);
    const other = feed("2", 2);
    const records = [item("new", [first]), item("watched", [first]), item("ignored", [first]), item("later", [first]), item("outside", [other])];
    records[1]!.status.state = "watched";
    records[2]!.status.state = "ignored";
    records[3]!.status.state = "watch_later";
    const filter = feedPage(feedKey(first.identity));
    assert.deepEqual(countStatuses({ items: filterItems(records, [first, other], filter, "all") }), { all: 4, unwatched: 1, watch_later: 1, watched: 1, ignored: 1 });
    assert.deepEqual(
        filterItems(records, [first, other], filter, "ignored").map(({ identity }) => identity.id),
        ["ignored"],
    );
});

test("every sidebar selection forms a union of videos from matching followed feeds", () => {
    const followed = feed("yes", 2);
    const unfollowed = feed("no", 1);
    unfollowed.status.followed = false;
    const feeds = [followed, unfollowed];
    const records = [item("followed-only", [followed]), item("unfollowed-only", [unfollowed]), item("collaboration", [followed, unfollowed]), item("unattributed", [])];
    assert.deepEqual(
        filterItems(records, feeds, allPage(), "all").map(({ identity }) => identity.id),
        ["collaboration", "followed-only"],
    );
    assert.equal(filterItems(records, feeds, priorityPage(1), "all").length, 0);
    assert.equal(filterItems(records, feeds, feedPage(feedKey(unfollowed.identity)), "all").length, 0);
    assert.equal(filterItems(records, feeds, priorityPage(2), "all").length, 2);
    assert.deepEqual(countStatuses({ items: filterItems(records, feeds, allPage(), "all") }), { all: 2, unwatched: 2, watch_later: 0, watched: 0, ignored: 0 });
    followed.status.followed = false;
    assert.equal(filterItems(records, feeds, allPage(), "all").length, 0);
});

test("sidebar unwatched counts match each selection, deduplicating collaborations within priority groups", () => {
    const first = feed("1", 1);
    const second = feed("2", 1);
    const unassigned = feed("3", null);
    const unfollowed = feed("4", 2);
    unfollowed.status.followed = false;
    const empty = feed("5", 7);
    const feeds = [first, second, unassigned, unfollowed, empty];
    const records = [
        item("shared", [first, second, unassigned]),
        item("one", [first]),
        item("outside", [unfollowed]),
        item("later", [second]),
        item("watched", [first]),
        item("ignored", [unassigned]),
    ];
    records[3]!.status.state = "watch_later";
    records[4]!.status.state = "watched";
    records[5]!.status.state = "ignored";
    const counts = countUnwatched(records, feeds);
    assert.equal(counts.all, 2);
    assert.equal(counts.priorities.get(1), 2);
    assert.equal(counts.priorities.get(null), 1);
    for (const priority of priorities) {
        assert.equal(counts.priorities.get(priority) ?? 0, filterItems(records, feeds, priorityPage(priority), "unwatched").length);
    }
    for (const feed of feeds) {
        assert.equal(counts.feeds.get(feedKey(feed.identity)) ?? 0, filterItems(records, feeds, feedPage(feedKey(feed.identity)), "unwatched").length);
    }
    first.status.priority = null;
    assert.equal(countUnwatched(records, feeds).priorities.get(null), 2);
    records[0]!.status.state = "watched";
    assert.equal(countUnwatched(records, feeds).all, 1);
});

test("category filters count the followed-feed union once and Unassigned matches only absent categories", () => {
    const first = feed("1", 1);
    const second = feed("2", 2);
    const unassigned = feed("3", null);
    const unfollowed = feed("4", null);
    first.status.categoryId = "coding";
    second.status.categoryId = "coding";
    unfollowed.status.categoryId = "other";
    unfollowed.status.followed = false;
    const feeds = [first, second, unassigned, unfollowed];
    const records = [item("shared", [first, second]), item("mixed", [first, unassigned]), item("outside", [unfollowed]), item("later", [second])];
    records[3]!.status.state = "watch_later";
    const counts = countUnwatched(records, feeds);
    assert.equal(counts.categories.get("coding"), 2);
    assert.equal(counts.categories.get(null), 1);
    for (const categoryId of ["coding", "other", null]) {
        assert.equal(counts.categories.get(categoryId) ?? 0, filterItems(records, feeds, categoryPage(categoryId), "unwatched").length);
    }
    assert.deepEqual(
        filterItems(records, feeds, categoryPage(null), "all").map(({ identity }) => identity.id),
        ["mixed"],
    );
});

test("supplied sort time can order items whose publication date is unknown", () => {
    const creator = feed("1", 1);
    const older = item("older", [creator], 100);
    const recent = item("recent", [creator], null);
    recent.sortTime = 200;
    assert.deepEqual(
        filterItems([older, recent], [creator], allPage(), "unwatched").map((record) => record.identity.id),
        ["recent", "older"],
    );
    assert.equal(recent.metadata.publishedAt, null);
    recent.metadata.publishedAt = 50;
    recent.sortTime = 50;
    assert.equal(videoTime(recent), 50);
});
