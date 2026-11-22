import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { compileModule } from "svelte/compiler";
import type { FeedView, LibraryView } from "../../../../../../src/app/contracts/library.ts";
import type { FeedPreferences } from "../../../../../../src/app/contracts/feed-preferences.ts";
import type { ActionControl, ControlGroup, InputControl } from "../../../../../../src/app/contracts/controls.ts";
import type { QueuePage } from "../../../../../../src/app/contracts/queue-page.ts";
import type { StatusChoice } from "../../../../../../src/app/presentation/filters/choices.ts";
import { feedKey } from "../../../../../../src/data/models/feed.ts";
import { feedPage } from "../../../../../../src/app/presentation/queue/pages/feed.ts";
import { categoryPage } from "../../../../../../src/app/presentation/queue/pages/category.ts";
import { allPage } from "../../../../../../src/app/presentation/queue/pages/all.ts";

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
const { createQueueHeaderViewModel } = await import("../../../../../../src/app/presentation/queue/header/model.ts");
const { createCategoryControl } = await import("../../../../../../src/app/controls/categories/control.svelte.ts");
hooks.deregister();

function fixture() {
    const feed: FeedView = {
        identity: { integration: "example", id: "1" },
        metadata: { name: "Creator", url: "https://example.com/creator", thumbnailUrl: "avatar.png" },
        status: { priority: 2, categoryId: "science", followed: true, itemsLoadState: "partial" },
    };
    const library: LibraryView = { items: [], feeds: [feed], categories: [{ id: "science", name: "Science" }], loading: false, error: "" };
    const preferences: FeedPreferences = { savingPriority: false, savingCategory: false, error: "", assignPriority: async () => {}, assignCategory: async () => {} };
    let page: QueuePage = feedPage(feedKey(feed.identity));
    let search = "";
    let status: StatusChoice = "unwatched";
    let resets = 0;
    const counts = { all: 3, unwatched: 2, watched: 1, watch_later: 0, ignored: 0 };
    const context = {
        get resolved() {
            return page.resolve(library);
        },
        get activeFeed() {
            return context.resolved?.sections.find((section) => section.kind === "feed")?.feed ?? null;
        },
        get search() {
            return search;
        },
        get status() {
            return status;
        },
        counts,
        selection: { id: "selection", controls: [] } as ControlGroup,
        select(value: QueuePage) {
            page = value;
        },
        searchFor(value: string) {
            search = value;
            resets++;
        },
        selectStatus(value: StatusChoice) {
            status = value;
            resets++;
        },
    };
    const categories = createCategoryControl(
        {
            update: async () => {
                throw new Error("Unexpected write");
            },
        },
        () => library.categories,
        () => false,
    );
    const header = createQueueHeaderViewModel(
        library,
        preferences,
        categories,
        [
            {
                feedControls: (identity) => {
                    assert.deepEqual(identity, feed.identity);
                    assert.equal("status" in identity, false);
                    return [{ id: "load-feed", controls: [] }];
                },
            },
        ],
        context,
    );
    function group(id: string): ControlGroup {
        const section = header.sections.find((section) => section.id === id);
        assert.equal(section?.kind, "controls");
        if (section?.kind !== "controls") assert.fail();
        return section.group;
    }
    return {
        header,
        categories,
        context,
        counts,
        group,
        get resets() {
            return resets;
        },
    };
}

test("header assembles title, separate priority row, generic categories, integration, and queue controls in order", () => {
    const f = fixture();
    assert.deepEqual(
        f.header.sections.map((section) => section.id),
        ["title", "feed-priority", "feed-categories", "load-feed", "queue-search", "watch-status", "selection"],
    );
    const title = f.header.sections[0];
    assert.equal(title?.kind, "title");
    if (title?.kind !== "title") assert.fail();
    assert.equal(title.url, "https://example.com/creator");
    const controls = f.group("feed-categories").controls;
    assert.deepEqual(
        controls.map((control) => control.kind),
        ["action", "action", "input", "action"],
    );
    assert.equal(controls[1]?.kind === "action" && controls[1].label, "Unassigned");
    assert.equal(f.group("feed-priority").controls.length, 8);
});

test("secondary category actions preserve editing state across rebuilt section descriptions", () => {
    const f = fixture();
    const category = f.group("feed-categories").controls[0] as ActionControl;
    assert.equal(category.actions?.length, 2);
    category.actions![0]!.run();
    const input = f.group("rename-category").controls[0] as InputControl;
    assert.equal(input.value, "Science");
    assert.equal(f.categories.editing?.name, "Science");
    input.change("New name");
    assert.equal(f.categories.editing?.name, "New name");
    f.context.searchFor("title");
    assert.equal((f.group("rename-category").controls[0] as InputControl).value, "New name");
    (f.group("rename-category").controls[2] as ActionControl).run();
    assert.equal(
        f.header.sections.some((section) => section.id === "rename-category"),
        false,
    );
});

test("search and status controls read current values and counts and invoke the supplied selection-reset actions", () => {
    const f = fixture();
    const input = f.group("queue-search").controls[1] as InputControl;
    input.change("Exact");
    assert.equal((f.group("queue-search").controls[1] as InputControl).value, "Exact");
    f.counts.watched = 4;
    const watched = f.group("watch-status").controls.find((control) => control.id === "watched") as ActionControl;
    assert.equal(watched.label, "Watched (4)");
    watched.run();
    assert.equal((f.group("watch-status").controls.find((control) => control.id === "watched") as ActionControl).selected, true);
    assert.equal(f.resets, 2);
});

test("changing pages removes feed-only controls and shows category members or the all-page header", () => {
    const f = fixture();
    f.context.select(categoryPage("science"));
    assert.deepEqual(
        f.header.sections.map((section) => section.id),
        ["title", "category-members", "queue-search", "watch-status", "selection"],
    );
    (f.group("category-members").controls[0] as ActionControl).run();
    assert.ok(f.header.sections.some((section) => section.id === "feed-priority"));
    f.context.select(allPage());
    assert.deepEqual(
        f.header.sections.map((section) => section.id),
        ["title", "queue-search", "watch-status", "selection"],
    );
});
