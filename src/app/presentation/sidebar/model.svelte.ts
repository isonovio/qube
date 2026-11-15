import type { SidebarModel, SidebarSection } from "../../contracts/sidebar.ts";
import type {
    FilterLibrary,
    QueueFilter,
    FilterEntry,
} from "../../contracts/filters.ts";
import { action } from "../../contracts/controls.ts";
import {
    countUnwatched,
    groupFeeds,
    priorities,
} from "../../../data/queries/queue.ts";
import type { LibraryItem } from "../../../data/models/library.ts";
import { createCategoryModel } from "../categories/model.svelte.ts";
import { allFilter } from "../queue/filters/all.ts";
import { priorityFilter } from "../queue/filters/priority.ts";
import { categoryFilter } from "../queue/filters/category.ts";
import { feedFilter } from "../queue/filters/feed.ts";

export function createSidebarModel(
    library: FilterLibrary & { items: LibraryItem[] },
    selected: () => QueueFilter,
    select: (filter: QueueFilter) => void,
): SidebarModel {
    let showAll = $state(false);
    const counts = $derived(countUnwatched(library.items, [...library.feeds]));
    function entry(
        filter: QueueFilter,
        label: string,
        count: number,
    ): FilterEntry {
        return {
            action: action(
                filter.id,
                label,
                () => select(filter),
                true,
                selected().id === filter.id,
            ),
            count,
        };
    }
    const categories = createCategoryModel(
        () => [...library.categories],
        () =>
            selected().id === categoryFilter(null).id
                ? null
                : library.categories.find(
                      (category) =>
                          selected().id === categoryFilter(category.id).id,
                  )?.id,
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
            return showAll || counts.all > 0
                ? entry(allFilter(), "ALL", counts.all)
                : null;
        },
        get emptyText() {
            return library.feeds.some((feed) => feed.preferences.followed)
                ? ""
                : "Load followed feeds to add creators here.";
        },
        get sections() {
            const result: SidebarSection[] = [];
            const filters = priorities
                .filter(
                    (priority) =>
                        showAll || (counts.priorities.get(priority) ?? 0) > 0,
                )
                .map((priority) =>
                    entry(
                        priorityFilter(priority),
                        String(priority ?? "None"),
                        counts.priorities.get(priority) ?? 0,
                    ),
                );
            if (filters.length)
                result.push({
                    kind: "filters",
                    section: {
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
                    feeds: group.feeds.filter(
                        (record) =>
                            showAll ||
                            (counts.feeds.get(record.feed.id) ?? 0) > 0,
                    ),
                }))
                .filter((group) => group.feeds.length);
            for (const group of visible)
                result.push({
                    kind: "filters",
                    section: {
                        id: `feeds:${group.priority}`,
                        title:
                            group.priority === null
                                ? "Unassigned"
                                : `Priority ${group.priority}`,
                        columns: 1,
                        filters: group.feeds.map(({ feed }) =>
                            entry(
                                feedFilter(feed.id),
                                feed.metadata.name,
                                counts.feeds.get(feed.id) ?? 0,
                            ),
                        ),
                    },
                });
            const unfinished = visible
                .flatMap((group) => group.feeds)
                .filter(
                    (record) =>
                        record.history === "partial" ||
                        record.history === "not_started",
                )
                .toSorted(
                    (a, b) =>
                        a.feed.type.localeCompare(b.feed.type) ||
                        a.feed.metadata.name.localeCompare(
                            b.feed.metadata.name,
                        ),
                );
            result.push({
                kind: "filters",
                section: {
                    id: "new",
                    title: "New",
                    columns: 1,
                    filters: unfinished.map(({ feed }) =>
                        entry(
                            feedFilter(feed.id),
                            feed.metadata.name,
                            counts.feeds.get(feed.id) ?? 0,
                        ),
                    ),
                    emptyText: "No unfinished feeds match the sidebar filters.",
                },
            });
            return result;
        },
    };
}
