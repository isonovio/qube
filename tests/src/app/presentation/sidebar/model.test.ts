import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { compileModule } from "svelte/compiler";
import type { FeedView, ItemView } from "../../../../../src/app/contracts/library.ts";
import { feedKey } from "../../../../../src/data/models/feed.ts";
import { allPage } from "../../../../../src/app/presentation/queue/pages/all.ts";

const hooks = registerHooks({
    load(url, context, nextLoad) {
        const result = nextLoad(url, context);
        if (!url.endsWith(".svelte.ts")) return result;
        return {
            ...result,
            format: "module",
            source: compileModule(stripTypeScriptTypes(String(result.source)), { filename: url.replace(/\.ts$/, ".js"), generate: "server" }).js.code,
        };
    },
});
const { createSidebarViewModel } = await import("../../../../../src/app/presentation/sidebar/model.svelte.ts");
const { createCategoryControl } = await import("../../../../../src/app/controls/categories/control.svelte.ts");
hooks.deregister();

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
        feeds: [{ id: feedKey(feed.identity), name: "Creator" }],
        sortTime: 1,
        playback: { segments: [], watched: null, total: null },
    };
    const library = { feeds: [feed], items: [item], categories: [{ id: "science", name: "Science" }] };
    let selected = allPage();
    const categoryControl = createCategoryControl(
        {
            update: async () => {
                throw new Error("Unexpected write");
            },
        },
        () => library.categories,
        () => false,
    );
    const sidebar = createSidebarViewModel(
        library,
        categoryControl,
        () => selected,
        (page) => {
            selected = page;
        },
    );
    const first = sidebar.entries[0]!;
    assert.equal(first.kind, "filter");
    if (first.kind !== "filter") assert.fail();
    assert.equal(first.entry.count, 1);
    assert.equal(first.entry.filter.matches(item), true);
    const categories = sidebar.entries.find((entry) => entry.kind === "group" && entry.group.id === "categories");
    if (categories?.kind !== "group") assert.fail();
    assert.equal(categories.group.filters.length, 1);
    assert.equal(categories.group.filters[0]!.action.actions?.length, 2);
    assert.equal(categories.group.controls?.[0]?.controls[0]?.kind, "input");
    categories.group.filters[0]!.action.actions![0]!.run();
    assert.equal(categoryControl.editing?.name, "Science");
    categories.group.filters[0]!.action.run();
    assert.equal(selected.resolve(library)?.title, "Science");
    sidebar.toggle.change(true);
    const expanded = sidebar.entries.find((entry) => entry.kind === "group" && entry.group.id === "categories");
    if (expanded?.kind !== "group") assert.fail();
    assert.equal(expanded.group.filters.at(-1)?.action.label, "Unassigned");
    assert.equal(expanded.group.filters.at(-1)?.count, 0);
});
