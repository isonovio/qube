import assert from "node:assert/strict";
import { test } from "node:test";
import { filterItems, groupFeeds, videoTime, countStatuses } from "../../../src/app/queue.ts";
import type { AppItemRecord } from "../../../src/app/item-operations.ts";
import type { AppFeedRecord } from "../../../src/app/feed-operations.ts";
import { bilibiliUp } from "../../../integrations/bilibili/models/feed.ts";
import { reconcileMetadata } from "../../../integrations/bilibili/models/video-refresh.ts";
import { snapshot, status } from "../../integrations/bilibili/fixtures.ts";

function feed(id: string, priority: number | null, name: string = id): AppFeedRecord {
    const creator = bilibiliUp(id, name);
    return { feed: creator, preferences: { feedId: creator.id, priority, followed: false, categories: [] } };
}

function item(id: string, creators: AppFeedRecord[], publishedAt: number | null = 100): AppItemRecord {
    const video = reconcileMetadata(null, snapshot());
    video.id = id;
    video.creators = creators.map((record) => record.feed);
    video.metadata.publishedAt = publishedAt;
    return { item: video, status: status(video) };
}

test("priority filters match exactly and collaborations appear once", () => {
    const first = feed("1", 1);
    const second = feed("2", 2);
    const collaboration = item("both", [first, second]);
    const items = [item("first", [first]), item("second", [second]), collaboration];
    assert.deepEqual(filterItems(items, [first, second], { type: "priority", priority: 2 }, "all").map(({ item }) => item.id), ["both", "second"]);
    assert.equal(filterItems(items, [first, second], { type: "feed", feedId: first.feed.id }, "all").length, 2);
});

test("unwatched excludes watched and ignored; all includes both", () => {
    const records = [item("new", []), item("watched", []), item("ignored", []), item("both", [])];
    records[1]!.status.watched = true;
    records[2]!.status.ignored = true;
    records[3]!.status.watched = true;
    records[3]!.status.ignored = true;
    assert.deepEqual(filterItems(records, [], { type: "all" }, "unwatched").map(({ item }) => item.id), ["new"]);
    assert.equal(filterItems(records, [], { type: "all" }, "all").length, 4);
    assert.equal(filterItems(records, [], { type: "all" }, "watched").length, 2);
});

test("sidebar groups linked feeds by priority and name, including unassigned", () => {
    const feeds = [feed("b", 2, "Beta"), feed("a", 2, "Alpha"), feed("u", null), feed("one", 1), feed("unused", 1)];
    const groups = groupFeeds([item("video", feeds.slice(0, 4))], feeds);
    assert.deepEqual(groups.map((group) => group.priority), [1, 2, null]);
    assert.deepEqual(groups[1]!.feeds.map(({ feed }) => feed.metadata.name), ["Alpha", "Beta"]);
    assert.equal(groups.flatMap((group) => group.feeds).length, 4);
});

test("publication/content updates sort newest first; fetch time is not publication", () => {
    const older = item("older", [], 100);
    const newer = item("newer", [], 200);
    const unknown = item("unknown", [], null);
    older.item.metadataFetchedAt = 9999;
    assert.equal(videoTime(older), 100);
    older.item.parts[0]!.contentChangedAt = 300;
    assert.deepEqual(filterItems([unknown, newer, older], [], { type: "all" }, "all").map(({ item }) => item.id), ["older", "newer", "unknown"]);
});


test("status counts reflect the selected feed and ignored includes watched-and-ignored videos", () => {
    const first = feed("1", 1);
    const other = feed("2", 2);
    const records = [item("new", [first]), item("watched", [first]), item("ignored", [first]), item("both", [first]), item("outside", [other])];
    records[1]!.status.watched = true;
    records[2]!.status.ignored = true;
    records[3]!.status.watched = true;
    records[3]!.status.ignored = true;
    const filter = { type: "feed" as const, feedId: first.feed.id };
    assert.deepEqual(countStatuses(filterItems(records, [first, other], filter, "all")), { all: 4, unwatched: 1, watched: 2, ignored: 2 });
    assert.deepEqual(filterItems(records, [first, other], filter, "ignored").map(({ item }) => item.id), ["both", "ignored"]);
});
