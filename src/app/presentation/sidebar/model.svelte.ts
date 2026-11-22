import type { LibraryWriter } from "../../../data/library/updates/records.ts";
import { feedKey } from "../../../data/models/feed.ts";
import type { SidebarViewModel, SidebarEntry, FilterEntry } from "../../contracts/sidebar.ts";
import type { PageLibrary, QueuePage } from "../../contracts/queue-page.ts";
import { action } from "../../contracts/controls.ts";
import { countUnwatched } from "../../services/library/queries/counts.ts";
import { groupFeeds, orderFeeds } from "../../services/library/queries/feeds.ts";
import { priorities } from "../filters/choices.ts";
import type { ItemView } from "../../contracts/library.ts";
import { createCategoryControl } from "../../controls/categories/control.svelte.ts";
import { categoryAction, categoryEditorGroups } from "../categories/controls.ts";
import { allPage } from "../queue/pages/all.ts";
import { priorityPage } from "../queue/pages/priority.ts";
import { categoryPage } from "../queue/pages/category.ts";
import { feedPage } from "../queue/pages/feed.ts";

export function createSidebarViewModel(
    library: PageLibrary & { data: LibraryWriter; readonly items: readonly ItemView[] },
    selected: () => QueuePage,
    select: (filter: QueuePage) => void,
): SidebarViewModel {
    let showAll = $state(false);
    const counts = $derived(countUnwatched(library.items, library.feeds));
    function entry(filter: QueuePage, label: string, count: number): FilterEntry {
        const resolved = filter.resolve(library);
        if (!resolved) throw new Error("Cannot present an unavailable queue page.");
        return {
            filter: resolved.filter,
            action: action(filter.id, label, () => select(filter), true, selected().id === filter.id),
            count,
        };
    }
    const categories = createCategoryControl(
        library.data,
        () => library.categories,
        () => false,
    );
    function selectCategory(id: string | null): void {
        select(categoryPage(id));
    }
    return {
        get toggle(): SidebarViewModel["toggle"] {
            return {
                kind: "toggle",
                id: "show-all",
                label: "Show all filters",
                checked: showAll,
                change: (value) => {
                    showAll = value;
                },
            };
        },
        get emptyText() {
            return library.feeds.some((feed) => feed.status.followed) ? "" : "Load followed feeds to add creators here.";
        },
        get entries() {
            const result: SidebarEntry[] = [];
            if (showAll || counts.all > 0) result.push({ kind: "filter", entry: entry(allPage(), "ALL", counts.all) });
            const filters = priorities
                .filter((priority) => showAll || (counts.priorities.get(priority) ?? 0) > 0)
                .map((priority) => entry(priorityPage(priority), String(priority ?? "None"), counts.priorities.get(priority) ?? 0));
            if (filters.length)
                result.push({
                    kind: "group",
                    group: {
                        id: "priorities",
                        title: "Priority",
                        columns: 2,
                        filters,
                    },
                });
            const selectedCategory = selected().id === categoryPage(null).id ? null : library.categories.find((category) => selected().id === categoryPage(category.id).id)?.id;
            const categoryEntries: FilterEntry[] = library.categories
                .filter((category) => showAll || (counts.categories.get(category.id) ?? 0) > 0)
                .map((category) => ({
                    ...entry(categoryPage(category.id), category.name, counts.categories.get(category.id) ?? 0),
                    action: categoryAction(category, selectedCategory, selectCategory, categories, false),
                }));
            if (showAll || (counts.categories.get(null) ?? 0) > 0)
                categoryEntries.push({
                    ...entry(categoryPage(null), "Unassigned", counts.categories.get(null) ?? 0),
                    action: categoryAction(null, selectedCategory, selectCategory, categories, false),
                });
            result.push({ kind: "group", group: { id: "categories", title: "Categories", filters: categoryEntries, controls: categoryEditorGroups(categories, false) } });
            const visible = groupFeeds(library.feeds)
                .map((group) => ({
                    ...group,
                    feeds: group.feeds.filter((record) => showAll || (counts.feeds.get(feedKey(record.identity)) ?? 0) > 0),
                }))
                .filter((group) => group.feeds.length);
            for (const group of visible)
                result.push({
                    kind: "group",
                    group: {
                        id: `feeds:${group.priority}`,
                        title: group.priority === null ? "Unassigned" : `Priority ${group.priority}`,
                        columns: 1,
                        filters: group.feeds.map((feed) => entry(feedPage(feedKey(feed.identity)), feed.metadata.name, counts.feeds.get(feedKey(feed.identity)) ?? 0)),
                    },
                });
            const unfinished = orderFeeds(
                visible.flatMap((group) => group.feeds).filter((record) => record.status.itemsLoadState === "partial" || record.status.itemsLoadState === "not_started"),
            );
            result.push({
                kind: "group",
                group: {
                    id: "new",
                    title: "New",
                    columns: 1,
                    filters: unfinished.map((feed) => entry(feedPage(feedKey(feed.identity)), feed.metadata.name, counts.feeds.get(feedKey(feed.identity)) ?? 0)),
                    emptyText: "No unfinished feeds match the sidebar filters.",
                },
            });
            return result;
        },
    };
}
