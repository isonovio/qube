import { searchFilter } from "../../services/library/filters/search.ts";
import { byStatusFilter } from "../../services/library/filters/status.ts";
import { countStatuses } from "../../../data/library/queries/items.ts";
import { feedKey } from "../../../data/models/feed.ts";
import { itemKey } from "../../../data/models/item.ts";
import type { LibraryView, FeedView } from "../../contracts/library.ts";
import type { ItemActions } from "../../contracts/item-actions.ts";
import type { FeedPreferences } from "../../contracts/feed-preferences.ts";
import type { MetadataControl } from "../../contracts/metadata.ts";
import { createQueueHeaderViewModel } from "./header.ts";
import type { IntegrationRuntime } from "../../contracts/integration.ts";
import type { QueueViewModel } from "../../contracts/queue.ts";
import type { QueuePage } from "../../contracts/queue-page.ts";
import { filterItems, sortItems } from "../../services/library/queries/items.ts";
import { type StatusChoice } from "../filters/choices.ts";
import { allPage } from "./pages/all.ts";
import { feedPage } from "./pages/feed.ts";
import { createSelectionController } from "./selection.svelte.ts";
import { createVisibleMetadata } from "../../services/metadata/visible.svelte.ts";
import { createItemCardViewModel } from "./items/card.ts";

export interface QueueController {
    readonly model: QueueViewModel;
    readonly activeFeed: FeedView | null;
    readonly selected: QueuePage;
    select(page: QueuePage): void;
    start(): void;
    dispose(): void;
}

export function createQueueController(
    library: LibraryView,
    items: ItemActions,
    feeds: FeedPreferences,
    details: Pick<MetadataControl, "ensure">,
    integrations: readonly Pick<IntegrationRuntime, "feedControls">[],
): QueueController {
    let selected = $state.raw<QueuePage>(allPage());
    let status = $state<StatusChoice>("unwatched");
    let search = $state("");
    let now = $state(Date.now());
    let timer: ReturnType<typeof setInterval> | undefined;
    const resolved = $derived(selected.resolve(library));
    const activeFeed = $derived(resolved?.sections.find((section) => section.kind === "feed")?.feed ?? null);
    const scoped = $derived(resolved ? filterItems(library.items, resolved.filter) : []);
    const matches = $derived(filterItems(scoped, searchFilter(search)));
    const counts = $derived(countStatuses({ items: matches }));
    const visible = $derived(sortItems(filterItems(matches, byStatusFilter(status))));
    const followed = $derived(new Set(library.feeds.filter((feed) => feed.status.followed).map((feed) => feedKey(feed.identity))));
    const selection = createSelectionController(
        () => visible,
        () => items.pending,
        items.updateStateMany,
    );
    const metadata = createVisibleMetadata(() => library.items, details.ensure);
    function select(filter: QueuePage): void {
        selected = filter;
        selection.reset();
    }
    function searchFor(value: string): void {
        search = value;
        selection.reset();
    }
    const cleanup = $effect.root(() => {
        $effect(() => {
            if (!library.loading && !resolved) select(selected.fallback());
        });
    });
    const error = $derived(items.error || feeds.error || library.error);
    const header = createQueueHeaderViewModel(library, feeds, integrations, {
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
        select,
        searchFor,
        selectStatus(value) {
            status = value;
            selection.reset();
        },
    });
    const model: QueueViewModel = {
        get title() {
            return header.title;
        },
        get url() {
            return header.url;
        },
        get thumbnailUrl() {
            return header.thumbnailUrl;
        },
        get titleControls() {
            return header.titleControls;
        },
        get sections() {
            return header.sections;
        },
        get search() {
            return header.search;
        },
        get statuses() {
            return header.statuses;
        },
        get selection() {
            return selection.controls;
        },
        get records() {
            return visible;
        },
        get key() {
            return JSON.stringify([selected.id, status, search]);
        },
        get error() {
            return error;
        },
        get emptyText() {
            return library.loading || error || visible.length
                ? ""
                : followed.size
                  ? "No saved videos match the selected filters and search."
                  : "No followed feeds loaded. Load followed feeds to get started.";
        },
        recordKey: (record) => itemKey(record.identity),
        card: (record) =>
            createItemCardViewModel(record, {
                now: () => now,
                followed: (id) => followed.has(id),
                selectFeed: (id) => select(feedPage(id)),
                update: items.updateState,
                available: (id) => !selection.saving && !items.pending.includes(id),
                selecting: () => selection.selecting,
                selected: (id) => selection.selected.has(id),
                toggle: selection.toggle,
                details: (id) => metadata.states[id],
                retry: (record) => metadata.refresh(record, true),
                visible: metadata.visible,
            }),
    };
    return {
        model,
        select,
        get activeFeed() {
            return activeFeed;
        },
        get selected() {
            return selected;
        },
        start(): void {
            metadata.start();
            timer = setInterval(() => {
                now = Date.now();
            }, 60000);
        },
        dispose(): void {
            cleanup();
            metadata.dispose();
            if (timer) clearInterval(timer);
        },
    };
}
