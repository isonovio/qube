import { feedKey } from "../../../data/models/feed.ts";
import type { SidebarModel, SidebarGroup } from "../../contracts/sidebar.ts";
import type { FilterLibrary, QueueFilter, FilterEntry } from "../../contracts/filters.ts";
import { action } from "../../contracts/controls.ts";
import { countUnwatched, groupFeeds, priorities } from "../../services/library/queue.ts";
import type { ItemView } from "../../contracts/library.ts";
import { createCategoryModel } from "../categories/model.svelte.ts";
import { allFilter } from "../queue/filters/all.ts";
import { priorityFilter } from "../queue/filters/priority.ts";
import { categoryFilter } from "../queue/filters/category.ts";
import { feedFilter } from "../queue/filters/feed.ts";

export function createSidebarModel(library: FilterLibrary & { items: ItemView[] }, selected: () => QueueFilter, select: (filter: QueueFilter) => void): SidebarModel {
    let showAll = $state(false);
    const counts = $derived(countUnwatched(library.items, [...library.feeds]));
    function entry(filter: QueueFilter, label: string, count: number): FilterEntry {
        return {
            action: action(filter.id, label, () => select(filter), true, selected().id === filter.id),
            count,
        };
    }
    const categories = createCategoryModel(
        () => [...library.categories],
        () => (selected().id === categoryFilter(null).id ? null : library.categories.find((category) => selected().id === categoryFilter(category.id).id)?.id),
        (id) => select(categoryFilter(id)),
        () => false,
        () => counts.categories,
        () => !showAll,
    );
    return {
        get toggle(): SidebarModel["toggle"] {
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
        get all() {
            return showAll || counts.all > 0 ? entry(allFilter(), "ALL", counts.all) : null;
        },
        get emptyText() {
            return library.feeds.some((feed) => feed.status.followed) ? "" : "Load followed feeds to add creators here.";
        },
        get groups() {
            const result: SidebarGroup[] = [];
            const filters = priorities
                .filter((priority) => showAll || (counts.priorities.get(priority) ?? 0) > 0)
                .map((priority) => entry(priorityFilter(priority), String(priority ?? "None"), counts.priorities.get(priority) ?? 0));
            if (filters.length)
                result.push({
                    kind: "filters",
                    group: {
                        id: "priorities",
                        title: "Priority",
                        columns: 2,
                        filters,
                    },
                });
            result.push({
                kind: "categories",
                id: "categories",
                title: "Categories",
                model: categories,
            });
            const visible = groupFeeds([...library.feeds])
                .map((group) => ({
                    ...group,
                    feeds: group.feeds.filter((record) => showAll || (counts.feeds.get(feedKey(record.identity)) ?? 0) > 0),
                }))
                .filter((group) => group.feeds.length);
            for (const group of visible)
                result.push({
                    kind: "filters",
                    group: {
                        id: `feeds:${group.priority}`,
                        title: group.priority === null ? "Unassigned" : `Priority ${group.priority}`,
                        columns: 1,
                        filters: group.feeds.map((feed) => entry(feedFilter(feedKey(feed.identity)), feed.metadata.name, counts.feeds.get(feedKey(feed.identity)) ?? 0)),
                    },
                });
            const unfinished = visible
                .flatMap((group) => group.feeds)
                .filter((record) => record.status.itemsLoadState === "partial" || record.status.itemsLoadState === "not_started")
                .toSorted((a, b) => a.identity.integration.localeCompare(b.identity.integration) || a.metadata.name.localeCompare(b.metadata.name));
            result.push({
                kind: "filters",
                group: {
                    id: "new",
                    title: "New",
                    columns: 1,
                    filters: unfinished.map((feed) => entry(feedFilter(feedKey(feed.identity)), feed.metadata.name, counts.feeds.get(feedKey(feed.identity)) ?? 0)),
                    emptyText: "No unfinished feeds match the sidebar filters.",
                },
            });
            return result;
        },
    };
}
