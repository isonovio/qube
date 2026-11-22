import { action, type ActionControl, type ControlGroup, type ToggleControl } from "#src/app/contracts/controls.ts";
import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import type { CategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import { categoryAction, categoryEditorGroups } from "#src/app/presentation/categories/controls.ts";
import { priorities } from "#src/app/presentation/filters/choices.ts";
import { allPage } from "#src/app/presentation/queue/pages/all.ts";
import { categoryPage } from "#src/app/presentation/queue/pages/category.ts";
import { feedPage } from "#src/app/presentation/queue/pages/feed.ts";
import type { PageLibrary, QueuePage } from "#src/app/presentation/queue/pages/page.ts";
import { priorityPage } from "#src/app/presentation/queue/pages/priority.ts";
import { countUnwatched } from "#src/app/services/library/queries/counts.ts";
import { type FeedGroup, groupFeeds, orderFeeds } from "#src/app/services/library/queries/feeds.ts";
import { feedKey } from "#src/data/models/feed.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";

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
    function shown(count: number): boolean {
        return showAll || count > 0;
    }

    function entry(page: QueuePage, label: string, count: number): FilterEntry {
        return { action: action(page.id, label, () => queue.select(page), { selected: queue.selected.id === page.id }), count };
    }

    function feedEntry(feed: FeedView): FilterEntry {
        const key = feedKey(feed.identity);
        return entry(feedPage(key), feed.metadata.name, counts.feeds.get(key) ?? 0);
    }

    function allEntries(): SidebarEntry[] {
        return shown(counts.all) ? [{ kind: "filter", entry: entry(allPage(), "ALL", counts.all) }] : [];
    }

    function priorityGroups(): SidebarEntry[] {
        const filters = priorities
            .map((priority) => ({ priority, count: counts.priorities.get(priority) ?? 0 }))
            .filter(({ count }) => shown(count))
            .map(({ priority, count }) => entry(priorityPage(priority), String(priority ?? "None"), count));
        return filters.length ? [{ kind: "group", group: { id: "priorities", title: "Priority", columns: 2, filters } }] : [];
    }

    // undefined while the queue shows something other than a category page.
    function selectedCategory(): string | null | undefined {
        if (queue.selected.id === categoryPage(null).id) return null;
        return library.categories.find((category) => queue.selected.id === categoryPage(category.id).id)?.id;
    }

    function categoryEntry(category: FeedCategory | null, selected: string | null | undefined): FilterEntry {
        const id = category?.id ?? null;
        return {
            ...entry(categoryPage(id), category?.name ?? "Unassigned", counts.categories.get(id) ?? 0),
            action: categoryAction(category, selected, (next) => queue.select(categoryPage(next)), categories, false),
        };
    }

    function categoryGroup(): SidebarEntry {
        const selected = selectedCategory();
        const filters = [...library.categories, null]
            .filter((category) => shown(counts.categories.get(category?.id ?? null) ?? 0))
            .map((category) => categoryEntry(category, selected));
        return { kind: "group", group: { id: "categories", title: "Categories", filters, controls: categoryEditorGroups(categories, false) } };
    }

    function shownFeedGroups(): FeedGroup[] {
        return groupFeeds(library.feeds)
            .map((group) => ({ ...group, feeds: group.feeds.filter((feed) => shown(counts.feeds.get(feedKey(feed.identity)) ?? 0)) }))
            .filter((group) => group.feeds.length);
    }

    function feedGroup(group: FeedGroup): SidebarEntry {
        const title = group.priority === null ? "Unassigned" : `Priority ${group.priority}`;
        return { kind: "group", group: { id: `feeds:${group.priority}`, title, columns: 1, filters: group.feeds.map(feedEntry) } };
    }

    function unfinishedGroup(groups: FeedGroup[]): SidebarEntry {
        const unfinished = orderFeeds(
            groups.flatMap((group) => group.feeds).filter((feed) => feed.status.itemsLoadState === "partial" || feed.status.itemsLoadState === "not_started"),
        );
        return { kind: "group", group: { id: "new", title: "New", columns: 1, filters: unfinished.map(feedEntry), emptyText: "No unfinished feeds match the sidebar filters." } };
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
            const feedGroups = shownFeedGroups();
            return [...allEntries(), ...priorityGroups(), categoryGroup(), ...feedGroups.map(feedGroup), unfinishedGroup(feedGroups)];
        },
    };
}
