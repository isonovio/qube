import assert from "node:assert/strict";
import { test } from "node:test";

import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import { allPage, categoryPage, fallbackPage, feedPage, pageId, priorityPage, samePage } from "#src/app/presentation/queue/pages/page.ts";
import { resolvePage } from "#src/app/presentation/queue/pages/resolve.ts";
import { filterItems as applyFilters, sortItems } from "#src/app/queries/items.ts";
import { feedKey } from "#src/data/models/feed.ts";

function feed(id: string, categoryId: string | null): FeedView {
    return {
        identity: { integration: "example", id },
        metadata: { name: id, url: "https://example.com", thumbnailUrl: "https://example.com/avatar.png" },
        status: { itemsLoadState: "unsupported", categoryId, priority: null, followed: true },
    };
}

test("category scope and panel members refresh together when assignments change", () => {
    const first = feed("a", "category");
    const second = feed("b", null);
    const library = {
        feeds: [first, second],
        categories: [{ id: "category", name: "Example" }],
    };
    const filter = categoryPage("category");
    assert.deepEqual(resolvePage(filter, library)?.sections, [{ kind: "members", feeds: [first] }]);
    second.status.categoryId = "category";
    assert.deepEqual(resolvePage(filter, library)?.sections, [{ kind: "members", feeds: [first, second] }]);
    library.categories = [];
    assert.equal(resolvePage(filter, library), null);
    assert.equal(resolvePage(fallbackPage(filter), library)?.title, "Unassigned");
});

test("unfollowing a selected feed invalidates its panel and falls back to all", () => {
    const selected = feed("a", null);
    const library = { feeds: [selected], categories: [] };
    const filter = feedPage(feedKey(selected.identity));
    assert.deepEqual(resolvePage(filter, library)?.sections, [{ kind: "feed", feed: selected }]);
    assert.equal(resolvePage(filter, library)?.thumbnailUrl, selected.metadata.thumbnailUrl);
    assert.equal(resolvePage(filter, library)?.title, selected.metadata.name);
    selected.status.followed = false;
    assert.equal(resolvePage(filter, library), null);
    assert.equal(resolvePage(fallbackPage(filter), library)?.title, "All followed feeds");
});

test("custom matching behavior works without registering another filter variant", () => {
    const items: ItemView[] = [null, 10, 20].map((time, index) => ({
        identity: { integration: "example", id: String(index) },
        metadata: { title: "Example", url: "", thumbnailUrl: null, publishedAt: time },
        status: { state: "unwatched" },
        feeds: [],
        sortTime: time,
        playback: { segments: [], watched: null, total: null },
    }));
    const result = sortItems(applyFilters(items, (item) => item.identity.id !== "1"));
    assert.deepEqual(
        result.map((item) => item.identity.id),
        ["2", "0"],
    );
    assert.deepEqual(
        items.map((item) => item.identity.id),
        ["0", "1", "2"],
    );
});

test("priority pages are titled by number and name, by number alone outside 1 to 7, and no priority is unassigned", () => {
    const library = { feeds: [], categories: [] };
    assert.equal(resolvePage(priorityPage(7), library)?.title, "7 Other");
    assert.equal(resolvePage(priorityPage(8), library)?.title, "8");
    assert.equal(resolvePage(priorityPage(null), library)?.title, "Unassigned");
});

test("pages are equal by kind and target, and every page has its own render ID", () => {
    const first = feedKey({ integration: "example", id: "1" });
    const second = feedKey({ integration: "example", id: "2" });
    const pages = [allPage(), priorityPage(null), priorityPage(1), categoryPage(null), categoryPage("1"), feedPage(first), feedPage(second)];
    for (const [index, page] of pages.entries()) {
        assert.deepEqual(
            pages.map((other) => samePage(page, other)),
            pages.map((_, position) => position === index),
        );
        assert.equal(samePage(page, structuredClone(page)), true);
    }
    assert.equal(new Set(pages.map(pageId)).size, pages.length);
    assert.deepEqual(pages.map(fallbackPage).map(pageId), ["all", "all", "all", "category:null", "category:null", "all", "all"]);
});
