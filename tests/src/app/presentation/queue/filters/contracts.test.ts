import { feedKey } from "../../../../../../src/data/models/feed.ts";
import { itemKey } from "../../../../../../src/data/models/item.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { categoryFilter } from "../../../../../../src/app/presentation/queue/filters/category.ts";
import { feedFilter } from "../../../../../../src/app/presentation/queue/filters/feed.ts";
import { queryItems } from "../../../../../../src/data/queries/filters.ts";
import type { LibraryFeed, LibraryItem } from "../../../../../../src/data/models/library.ts";

function feed(id: string, categoryId: string | null): LibraryFeed {
    return {
        identity: { integration: "example", id },
        metadata: { name: id, url: "https://example.com", thumbnailUrl: "https://example.com/avatar.png" },
        history: "unsupported",
        status: { categoryId, priority: null, followed: true },
    };
}

test("category scope and panel members refresh together when assignments change", () => {
    const first = feed("a", "category");
    const second = feed("b", null);
    const library = {
        feeds: [first, second],
        categories: [{ id: "category", name: "Example" }],
    };
    const filter = categoryFilter("category");
    assert.deepEqual(filter.resolve(library)?.sections, [{ kind: "members", feeds: [first] }]);
    second.status.categoryId = "category";
    assert.deepEqual(filter.resolve(library)?.sections, [{ kind: "members", feeds: [first, second] }]);
    library.categories = [];
    assert.equal(filter.resolve(library), null);
    assert.equal(filter.fallback().resolve(library)?.title, "Unassigned");
});

test("unfollowing a selected feed invalidates its panel and falls back to all", () => {
    const selected = feed("a", null);
    const library = { feeds: [selected], categories: [] };
    const filter = feedFilter(feedKey(selected.identity));
    assert.deepEqual(filter.resolve(library)?.sections, [{ kind: "feed", feed: selected }]);
    assert.equal(filter.resolve(library)?.thumbnailUrl, selected.metadata.thumbnailUrl);
    assert.equal(filter.resolve(library)?.title, selected.metadata.name);
    selected.status.followed = false;
    assert.equal(filter.resolve(library), null);
    assert.equal(filter.fallback().resolve(library)?.title, "All followed feeds");
});

test("custom matching behavior works without registering another filter variant", () => {
    const items: LibraryItem[] = [null, 10, 20].map((time, index) => ({
        identity: { integration: "example", id: String(index) },
        metadata: { title: "Example", url: "", thumbnailUrl: null, publishedAt: time, parts: [] },
        status: { state: "unwatched", parts: [] },
        feeds: [],
        sortTime: time,
        duration: () => null,
        summary: { feeds: [], sortTime: time, timeLabel: "", playback: null },
    }));
    const result = queryItems(items, {
        matches: (item) => item.identity.id !== "1",
    });
    assert.deepEqual(
        result.map((item) => item.identity.id),
        ["2", "0"],
    );
    assert.deepEqual(
        items.map((item) => item.identity.id),
        ["0", "1", "2"],
    );
});
