import assert from "node:assert/strict";
import { test } from "node:test";

import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import { createCategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import { allPage } from "#src/app/presentation/queue/pages/page.ts";
import { resolvePage } from "#src/app/presentation/queue/pages/resolve.ts";
import { createSidebarViewModel } from "#src/app/presentation/sidebar/model.svelte.ts";
import { feedKey } from "#src/data/models/feed.ts";

test("sidebar uses ordinary entries and groups, retains category tools, and selects page context", () => {
    const feed: FeedView = {
        identity: { integration: "example", id: "creator" },
        metadata: { name: "Creator", url: "https://example.com", thumbnailUrl: null },
        status: { followed: true, priority: 1, categoryId: "science", itemsLoadState: "partial" },
    };
    const item: ItemView = {
        identity: { integration: "example", id: "video" },
        metadata: { title: "Video", url: "", thumbnailUrl: null, publishedAt: 1 },
        status: { state: "unwatched" },
        feeds: [{ key: feedKey(feed.identity), name: "Creator" }],
        sortTime: 1,
        playback: { segments: [], watched: null, total: null },
    };
    const library = { feeds: [feed], items: [item], categories: [{ id: "science", name: "Science" }] };
    let selected = allPage();
    const categoryControl = createCategoryControl({
        update: async () => {
            throw new Error("Unexpected write");
        },
    });
    const sidebar = createSidebarViewModel(library, categoryControl, {
        get selected() {
            return selected;
        },
        select(page) {
            selected = page;
        },
    });
    const first = sidebar.entries[0]!;
    assert.equal(first.kind, "filter");
    if (first.kind !== "filter") assert.fail();
    assert.equal(first.entry.count, 1);
    const groups = sidebar.entries.flatMap((entry) => (entry.kind === "group" ? [entry.group] : []));
    assert.deepEqual(
        groups.find((group) => group.id === "priorities")?.filters.map((filter) => filter.action.label),
        ["1 All Checked"],
    );
    assert.equal(groups.find((group) => group.id === "feeds:1")?.title, "1 All Checked");
    const categories = sidebar.entries.find((entry) => entry.kind === "group" && entry.group.id === "categories");
    if (categories?.kind !== "group") assert.fail();
    assert.equal(categories.group.filters.length, 1);
    assert.equal(categories.group.filters[0]!.action.actions?.length, 2);
    assert.equal(categories.group.controls?.[0]?.controls[0]?.kind, "input");
    void categories.group.filters[0]!.action.actions[0]!.run();
    assert.equal(categoryControl.renaming?.name, "Science");
    void categories.group.filters[0]!.action.run();
    assert.equal(resolvePage(selected, library)?.title, "Science");
    sidebar.toggle.change(true);
    const expanded = sidebar.entries.find((entry) => entry.kind === "group" && entry.group.id === "categories");
    if (expanded?.kind !== "group") assert.fail();
    assert.equal(expanded.group.filters.at(-1)?.action.label, "Unassigned");
    assert.equal(expanded.group.filters.at(-1)?.count, 0);
});
