import { queryItems } from "../../../../src/data/queries/filters.ts";
import type { LibraryItem } from "../../../../src/data/models/library.ts";
import type { QueueFilter } from "../../../../src/app/contracts/filters.ts";
import type { StatusFilter } from "../../../../src/data/queries/queue.ts";
import { allFilter } from "../../../../src/app/presentation/queue/filters/all.ts";
import { feedFilter } from "../../../../src/app/presentation/queue/filters/feed.ts";
import { priorityFilter } from "../../../../src/app/presentation/queue/filters/priority.ts";
import { categoryFilter } from "../../../../src/app/presentation/queue/filters/category.ts";

function filterItems(
    items: LibraryItem[],
    feeds: AppFeedRecord[],
    filter: QueueFilter,
    status: StatusFilter,
): LibraryItem[] {
    const categories = [
        ...new Set(feeds.map((feed) => feed.preferences.categoryId)),
    ]
        .filter((id) => id !== null)
        .map((id) => ({ id, name: id }));
    const scope = filter.resolve({ feeds, categories })?.scope;
    return scope
        ? queryItems(items, scope).filter(
              (record) => status === "all" || record.status.state === status,
          )
        : [];
}
function videoTime(record: LibraryItem): number | null {
    return record.summary.sortTime;
}
import { bilibiliData } from "../../../../integrations/bilibili/data/provider.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    groupFeeds,
    countStatuses,
    countUnwatched,
    priorities,
} from "../../../../src/data/queries/queue.ts";
import type { AppItemRecord } from "../../../../integrations/bilibili/data/item.ts";
import type { LibraryFeed } from "../../../../src/data/models/library.ts";
type AppFeedRecord = LibraryFeed & { feed: ReturnType<typeof bilibiliUp> };
import { bilibiliUp } from "../../../../integrations/bilibili/models/feed.ts";
import { reconcileMetadata } from "../../../../integrations/bilibili/models/video-refresh.ts";
import { snapshot, status } from "../../../integrations/bilibili/fixtures.ts";

function feed(
    id: string,
    priority: number | null,
    name: string = id,
): AppFeedRecord {
    const creator = bilibiliUp(id, name);
    return {
        feed: creator,
        history: "not_started",
        preferences: {
            feedId: creator.id,
            priority,
            followed: true,
            categoryId: null,
        },
    };
}

function item(
    id: string,
    creators: AppFeedRecord[],
    publishedAt: number | null = 100,
) {
    const video = reconcileMetadata(null, snapshot());
    video.id = id;
    video.creators = creators.map((record) => record.feed);
    video.metadata.publishedAt = publishedAt;
    const record = { item: video, status: status(video) };
    return {
        ...record,
        get summary() {
            return bilibiliData.projectItem(record).summary;
        },
    };
}

test("priority filters match exactly and collaborations appear once", () => {
    const first = feed("1", 1);
    const second = feed("2", 2);
    const collaboration = item("both", [first, second]);
    const items = [
        item("first", [first]),
        item("second", [second]),
        collaboration,
    ];
    assert.deepEqual(
        filterItems(items, [first, second], priorityFilter(2), "all").map(
            ({ item }) => item.id,
        ),
        ["both", "second"],
    );
    assert.equal(
        filterItems(items, [first, second], feedFilter(first.feed.id), "all")
            .length,
        2,
    );
});

test("unwatched includes only unlabeled items; all includes every state", () => {
    const creator = feed("1", 1);
    const records = [
        item("new", [creator]),
        item("watched", [creator]),
        item("ignored", [creator]),
        item("later", [creator]),
    ];
    records[1]!.status.state = "watched";
    records[2]!.status.state = "ignored";
    records[3]!.status.state = "watch_later";
    assert.deepEqual(
        filterItems(records, [creator], allFilter(), "unwatched").map(
            ({ item }) => item.id,
        ),
        ["new"],
    );
    assert.equal(filterItems(records, [creator], allFilter(), "all").length, 4);
    assert.deepEqual(
        filterItems(records, [creator], allFilter(), "watch_later").map(
            ({ item }) => item.id,
        ),
        ["later"],
    );
    assert.equal(
        filterItems(records, [creator], allFilter(), "watched").length,
        1,
    );
});

test("sidebar groups followed feeds by priority and name, including unassigned", () => {
    const feeds = [
        feed("b", 2, "Beta"),
        feed("a", 2, "Alpha"),
        feed("u", null),
        feed("one", 1),
        feed("unused", 1),
    ];
    feeds[4]!.preferences.followed = false;
    const groups = groupFeeds(feeds);
    assert.deepEqual(
        groups.map((group) => group.priority),
        [1, 2, null],
    );
    assert.deepEqual(
        groups[1]!.feeds.map(({ feed }) => feed.metadata.name),
        ["Alpha", "Beta"],
    );
    assert.equal(groups.flatMap((group) => group.feeds).length, 4);
});

test("publication/content updates sort newest first; fetch time is not publication", () => {
    const creator = feed("1", 1);
    const older = item("older", [creator], 100);
    const newer = item("newer", [creator], 200);
    const unknown = item("unknown", [creator], null);
    older.item.metadataFetchedAt = 9999;
    assert.equal(videoTime(older), 100);
    older.item.parts[0]!.contentChangedAt = 300;
    assert.deepEqual(
        filterItems([unknown, newer, older], [creator], allFilter(), "all").map(
            ({ item }) => item.id,
        ),
        ["older", "newer", "unknown"],
    );
});

test("status counts include watch later and reflect the selected feed", () => {
    const first = feed("1", 1);
    const other = feed("2", 2);
    const records = [
        item("new", [first]),
        item("watched", [first]),
        item("ignored", [first]),
        item("later", [first]),
        item("outside", [other]),
    ];
    records[1]!.status.state = "watched";
    records[2]!.status.state = "ignored";
    records[3]!.status.state = "watch_later";
    const filter = feedFilter(first.feed.id);
    assert.deepEqual(
        countStatuses(filterItems(records, [first, other], filter, "all")),
        { all: 4, unwatched: 1, watch_later: 1, watched: 1, ignored: 1 },
    );
    assert.deepEqual(
        filterItems(records, [first, other], filter, "ignored").map(
            ({ item }) => item.id,
        ),
        ["ignored"],
    );
});

test("every sidebar selection forms a union of videos from matching followed feeds", () => {
    const followed = feed("yes", 2);
    const unfollowed = feed("no", 1);
    unfollowed.preferences.followed = false;
    const feeds = [followed, unfollowed];
    const records = [
        item("followed-only", [followed]),
        item("unfollowed-only", [unfollowed]),
        item("collaboration", [followed, unfollowed]),
        item("unattributed", []),
    ];
    assert.deepEqual(
        filterItems(records, feeds, allFilter(), "all").map(
            ({ item }) => item.id,
        ),
        ["collaboration", "followed-only"],
    );
    assert.equal(
        filterItems(records, feeds, priorityFilter(1), "all").length,
        0,
    );
    assert.equal(
        filterItems(records, feeds, feedFilter(unfollowed.feed.id), "all")
            .length,
        0,
    );
    assert.equal(
        filterItems(records, feeds, priorityFilter(2), "all").length,
        2,
    );
    assert.deepEqual(
        countStatuses(filterItems(records, feeds, allFilter(), "all")),
        { all: 2, unwatched: 2, watch_later: 0, watched: 0, ignored: 0 },
    );
    followed.preferences.followed = false;
    assert.equal(filterItems(records, feeds, allFilter(), "all").length, 0);
});

test("sidebar unwatched counts match each selection, deduplicating collaborations within priority groups", () => {
    const first = feed("1", 1);
    const second = feed("2", 1);
    const unassigned = feed("3", null);
    const unfollowed = feed("4", 2);
    unfollowed.preferences.followed = false;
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
        assert.equal(
            counts.priorities.get(priority) ?? 0,
            filterItems(records, feeds, priorityFilter(priority), "unwatched")
                .length,
        );
    }
    for (const { feed } of feeds) {
        assert.equal(
            counts.feeds.get(feed.id) ?? 0,
            filterItems(records, feeds, feedFilter(feed.id), "unwatched")
                .length,
        );
    }
    first.preferences.priority = null;
    assert.equal(countUnwatched(records, feeds).priorities.get(null), 2);
    records[0]!.status.state = "watched";
    assert.equal(countUnwatched(records, feeds).all, 1);
});

test("category filters count the followed-feed union once and Unassigned matches only absent categories", () => {
    const first = feed("1", 1);
    const second = feed("2", 2);
    const unassigned = feed("3", null);
    const unfollowed = feed("4", null);
    first.preferences.categoryId = "coding";
    second.preferences.categoryId = "coding";
    unfollowed.preferences.categoryId = "other";
    unfollowed.preferences.followed = false;
    const feeds = [first, second, unassigned, unfollowed];
    const records = [
        item("shared", [first, second]),
        item("mixed", [first, unassigned]),
        item("outside", [unfollowed]),
        item("later", [second]),
    ];
    records[3]!.status.state = "watch_later";
    const counts = countUnwatched(records, feeds);
    assert.equal(counts.categories.get("coding"), 2);
    assert.equal(counts.categories.get(null), 1);
    for (const categoryId of ["coding", "other", null]) {
        assert.equal(
            counts.categories.get(categoryId) ?? 0,
            filterItems(records, feeds, categoryFilter(categoryId), "unwatched")
                .length,
        );
    }
    assert.deepEqual(
        filterItems(records, feeds, categoryFilter(null), "all").map(
            ({ item }) => item.id,
        ),
        ["mixed"],
    );
});

test("recent dynamic videos sort before older videos while waiting for full publication metadata", () => {
    const creator = feed("1", 1);
    const older = item("older", [creator], 100);
    const recent = item("recent", [creator], null);
    recent.item.activityAt = 200;
    assert.deepEqual(
        filterItems([older, recent], [creator], allFilter(), "unwatched").map(
            (record) => record.item.id,
        ),
        ["recent", "older"],
    );
    assert.equal(recent.item.metadata.publishedAt, null);
    recent.item.metadata.publishedAt = 50;
    assert.equal(videoTime(recent), 50);
});
