import type { IntegrationRuntime } from "#src/app/contracts/integration.ts";
import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import type { CategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import type { FeedPreferences } from "#src/app/controls/feeds/preferences.svelte.ts";
import type { ItemActions } from "#src/app/controls/items/state.svelte.ts";
import type { MetadataControl } from "#src/app/controls/metadata/control.ts";
import type { StatusChoice } from "#src/app/presentation/filters/choices.ts";
import type { QueueHeaderViewModel } from "#src/app/presentation/queue/header/model.ts";
import type { ItemCardViewModel } from "#src/app/presentation/queue/items/card.ts";
import type { QueuePage } from "#src/app/presentation/queue/pages/page.ts";
import { searchFilter } from "#src/app/services/library/filters/search.ts";
import { byStatusFilter } from "#src/app/services/library/filters/status.ts";
import { filterItems, sortItems } from "#src/app/services/library/queries/items.ts";
import type { LibraryView } from "#src/app/services/library/state.svelte.ts";
import { createVisibleMetadata } from "#src/app/services/metadata/visible.svelte.ts";
import { failureMessage, isRunning } from "#src/app/services/operations/operation.svelte.ts";
import { countStatuses } from "#src/data/library/queries/items.ts";
import { feedKey } from "#src/data/models/feed.ts";
import { itemKey } from "#src/data/models/item.ts";

import { createQueueHeaderViewModel } from "./header/model.ts";
import { createItemCardViewModel } from "./items/card.ts";
import { allPage } from "./pages/all.ts";
import { feedPage } from "./pages/feed.ts";
import { createSelectionController } from "./selection.svelte.ts";

export interface QueueViewModel {
    readonly header: QueueHeaderViewModel;
    readonly records: readonly ItemView[];
    readonly key: string;
    readonly error: string;
    readonly emptyText: string;
    recordKey(record: ItemView): string;
    card(record: ItemView): ItemCardViewModel;
}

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
    categories: CategoryControl,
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
    const loading = $derived(library.status.phase === "loading");
    const error = $derived(items.error || failureMessage(feeds.priority) || failureMessage(feeds.category) || (library.status.phase === "failed" ? library.status.message : ""));
    const cleanup = $effect.root(() => {
        $effect(() => {
            if (!loading && !resolved) select(selected.fallback());
        });
    });
    const header = createQueueHeaderViewModel(library, feeds, categories, integrations, {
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
        get selection() {
            return selection.controls;
        },
        select,
        searchFor,
        selectStatus(value) {
            status = value;
            selection.reset();
        },
    });
    const model: QueueViewModel = {
        header,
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
            return loading || error || visible.length
                ? ""
                : followed.size
                  ? "No saved videos match the selected filters and search."
                  : "No followed feeds loaded. Load followed feeds to get started.";
        },
        recordKey: (record) => itemKey(record.identity),
        card: (record) =>
            createItemCardViewModel(record, {
                now: () => now,
                followed: (key) => followed.has(key),
                selectFeed: (key) => select(feedPage(key)),
                update: items.updateState,
                available: (key) => !isRunning(selection.state) && !items.pending.includes(key),
                selecting: () => selection.selecting,
                selected: (key) => selection.selected.has(key),
                toggle: selection.toggle,
                details: (key) => metadata.states[key],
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
