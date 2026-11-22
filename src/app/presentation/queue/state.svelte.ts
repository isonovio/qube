import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import type { ItemActions } from "#src/app/controls/items/state.svelte.ts";
import type { StatusChoice } from "#src/app/presentation/filters/choices.ts";
import { allPage, type QueuePage } from "#src/app/presentation/queue/pages/page.ts";
import { type ResolvedPage, resolvePage } from "#src/app/presentation/queue/pages/resolve.ts";
import { byStatusFilter, filterItems, searchFilter, sortItems } from "#src/app/queries/items.ts";
import type { LibraryView } from "#src/app/services/library/state.svelte.ts";
import { countStatuses } from "#src/data/library/queries/items.ts";

import { createSelectionController, type SelectionController } from "./selection.svelte.ts";

// What the queue is showing: the page, search and status that are chosen, the items they leave, and the multiselect over those items.
export interface QueueState {
    readonly page: QueuePage;
    // null when the page no longer exists in the library.
    readonly resolved: ResolvedPage | null;
    readonly activeFeed: FeedView | null;
    readonly search: string;
    readonly status: StatusChoice;
    // Items per status after the page and the search, before the status choice.
    readonly counts: Readonly<Record<StatusChoice, number>>;
    readonly visible: readonly ItemView[];
    readonly selection: SelectionController;
    // Each of these also resets the selection, which belongs to the items that were visible.
    select(page: QueuePage): void;
    searchFor(value: string): void;
    selectStatus(status: StatusChoice): void;
}

export function createQueueState(library: Pick<LibraryView, "items" | "feeds" | "categories">, items: Pick<ItemActions, "pending" | "updateStateMany">): QueueState {
    let page = $state.raw<QueuePage>(allPage());
    let status = $state<StatusChoice>("unwatched");
    let search = $state("");
    const resolved = $derived(resolvePage(page, library));
    const activeFeed = $derived(resolved?.sections.find((section) => section.kind === "feed")?.feed ?? null);
    const scoped = $derived(resolved ? filterItems(library.items, resolved.filter) : []);
    const matches = $derived(filterItems(scoped, searchFilter(search)));
    const counts = $derived(countStatuses({ items: matches }));
    const visible = $derived(sortItems(filterItems(matches, byStatusFilter(status))));
    const selection = createSelectionController(() => visible, items);

    return {
        selection,
        get page() {
            return page;
        },
        get resolved() {
            return resolved;
        },
        get activeFeed() {
            return activeFeed;
        },
        get search() {
            return search;
        },
        get status() {
            return status;
        },
        get counts() {
            return counts;
        },
        get visible() {
            return visible;
        },
        select(next) {
            page = next;
            selection.reset();
        },
        searchFor(value) {
            search = value;
            selection.reset();
        },
        selectStatus(next) {
            status = next;
            selection.reset();
        },
    };
}
