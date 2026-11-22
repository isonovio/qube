import { action, type ActionControl, type ControlGroup, type ToggleControl } from "#src/app/contracts/controls.ts";
import type { ItemView } from "#src/app/contracts/library.ts";
import type { CategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import { categoryAction, categoryEditorGroups } from "#src/app/presentation/categories/controls.ts";
import { priorities } from "#src/app/presentation/filters/choices.ts";
import { allPage } from "#src/app/presentation/queue/pages/all.ts";
import { categoryPage } from "#src/app/presentation/queue/pages/category.ts";
import { feedPage } from "#src/app/presentation/queue/pages/feed.ts";
import type { PageLibrary, QueuePage } from "#src/app/presentation/queue/pages/page.ts";
import { priorityPage } from "#src/app/presentation/queue/pages/priority.ts";
import { countUnwatched } from "#src/app/services/library/queries/counts.ts";
import { groupFeeds, orderFeeds } from "#src/app/services/library/queries/feeds.ts";
import { feedKey } from "#src/data/models/feed.ts";

export interface FilterEntry {
    action: ActionControl;
    count?: number;
}
export interface FilterGroup {
    id: string;
    title: string;
    columns?: number;
    filters: readonly FilterEntry[];
    controls?: readonly ControlGroup[];
    emptyText?: string;
}
export type SidebarEntry = { kind: "filter"; entry: FilterEntry } | { kind: "group"; group: FilterGroup };
export interface SidebarViewModel {
    toggle: ToggleControl;
    entries: readonly SidebarEntry[];
    emptyText: string;
}

export function createSidebarViewModel(
    library: PageLibrary & { readonly items: readonly ItemView[] },
    categories: CategoryControl,
    queue: { readonly selected: QueuePage; select(page: QueuePage): void },
): SidebarViewModel {
    let showAll = $state(false);
    const counts = $derived(countUnwatched(library.items, library.feeds));
    function entry(page: QueuePage, label: string, count: number): FilterEntry {
        return {
            action: action(page.id, label, () => queue.select(page), true, queue.selected.id === page.id),
            count,
        };
    }
    function selectCategory(id: string | null): void {
        queue.select(categoryPage(id));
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
            const selectedCategory =
                queue.selected.id === categoryPage(null).id ? null : library.categories.find((category) => queue.selected.id === categoryPage(category.id).id)?.id;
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
