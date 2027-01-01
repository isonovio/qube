import assert from "node:assert/strict";
import { test } from "node:test";

import type { ActionControl, ControlGroup, InputControl } from "#src/app/contracts/controls.ts";
import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import { createCategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import type { FeedPreferences } from "#src/app/controls/feeds/preferences.svelte.ts";
import { createQueueHeaderViewModel } from "#src/app/presentation/queue/header/model.ts";
import { allPage, categoryPage, feedPage } from "#src/app/presentation/queue/pages/page.ts";
import { createQueueState } from "#src/app/presentation/queue/state.svelte.ts";
import type { LibraryView } from "#src/app/services/library/state.svelte.ts";
import { feedKey } from "#src/data/models/feed.ts";

function fixture() {
    const feed: FeedView = {
        identity: { integration: "example", id: "1" },
        metadata: { name: "Creator", url: "https://example.com/creator", thumbnailUrl: "avatar.png" },
        status: { priority: 2, categoryId: "science", followed: true, itemsLoadState: "partial" },
    };
    function item(id: string, state: ItemView["status"]["state"]): ItemView {
        return {
            identity: { integration: "example", id },
            metadata: { title: id, url: "", thumbnailUrl: null, publishedAt: null },
            status: { state },
            feeds: [{ key: feedKey(feed.identity), name: feed.metadata.name }],
            sortTime: null,
            playback: { segments: [], watched: null, total: null },
        };
    }
    const library = {
        items: [item("first", "unwatched"), item("second", "unwatched"), item("third", "watched")],
        feeds: [feed],
        categories: [{ id: "science", name: "Science" }],
        status: { phase: "ready" } as LibraryView["status"],
    };
    const preferences: FeedPreferences = { priority: { phase: "idle" }, category: { phase: "idle" }, assignPriority: async () => {}, assignCategory: async () => {} };
    const queue = createQueueState(library, { pending: [], updateStateMany: async () => {} });
    queue.select(feedPage(feedKey(feed.identity)));
    const categories = createCategoryControl({
        update: async () => {
            throw new Error("Unexpected write");
        },
    });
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
        queue,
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
        queue,
        library,
        item,
        group,
    };
}

test("header assembles title, separate priority row, generic categories, integration, and queue controls in order", () => {
    const f = fixture();
    assert.deepEqual(
        f.header.sections.map((section) => section.id),
        ["title", "feed-priority", "feed-categories", "load-feed", "queue-search", "watch-status", "Queue selection"],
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
    const priorities = f.group("feed-priority").controls as ActionControl[];
    assert.deepEqual(
        priorities.map((control) => control.label),
        ["1 All Checked", "2 Check New", "3 Watch Next", "4 Listen Next", "5 Can Watch", "6 Can Listen", "7 Other", "None"],
    );
    assert.equal(priorities.find((control) => control.selected)?.title, "Assign priority 2 Check New");
});

test("secondary category actions preserve editing state across rebuilt section descriptions", () => {
    const f = fixture();
    const category = f.group("feed-categories").controls[0] as ActionControl;
    assert.equal(category.actions?.length, 2);
    void category.actions[0]!.run();
    const input = f.group("rename-category").controls[0] as InputControl;
    assert.equal(input.value, "Science");
    assert.equal(f.categories.renaming?.name, "Science");
    input.change("New name");
    assert.equal(f.categories.renaming?.name, "New name");
    f.queue.searchFor("title");
    assert.equal((f.group("rename-category").controls[0] as InputControl).value, "New name");
    void (f.group("rename-category").controls[2] as ActionControl).run();
    assert.equal(
        f.header.sections.some((section) => section.id === "rename-category"),
        false,
    );
});

test("search and status controls read current values and counts, and changing either resets the selection", () => {
    const f = fixture();
    const watched = () => f.group("watch-status").controls.find((control) => control.id === "watched") as ActionControl;
    const startSelecting = () => void (f.group("Queue selection").controls[0] as ActionControl).run();
    assert.equal(watched().label, "Watched (1)");
    f.library.items = [...f.library.items, f.item("fourth", "watched")];
    assert.equal(watched().label, "Watched (2)");

    startSelecting();
    assert.equal(f.queue.selection.selecting, true);
    (f.group("queue-search").controls[1] as InputControl).change("th");
    assert.equal((f.group("queue-search").controls[1] as InputControl).value, "th");
    assert.equal(watched().label, "Watched (2)");
    assert.equal(f.queue.selection.selecting, false);

    startSelecting();
    void watched().run();
    assert.equal(watched().selected, true);
    assert.deepEqual(
        f.queue.visible.map((record) => record.identity.id),
        ["fourth", "third"],
    );
    assert.equal(f.queue.selection.selecting, false);
});

test("changing pages removes feed-only controls and shows category members or the all-page header", () => {
    const f = fixture();
    f.queue.select(categoryPage("science"));
    assert.deepEqual(
        f.header.sections.map((section) => section.id),
        ["title", "category-members", "queue-search", "watch-status", "Queue selection"],
    );
    void (f.group("category-members").controls[0] as ActionControl).run();
    assert.ok(f.header.sections.some((section) => section.id === "feed-priority"));
    f.queue.select(allPage());
    assert.deepEqual(
        f.header.sections.map((section) => section.id),
        ["title", "queue-search", "watch-status", "Queue selection"],
    );
});
