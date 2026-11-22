import type { IntegrationRuntime } from "#src/app/contracts/integration.ts";
import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import type { CategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import type { FeedPreferences } from "#src/app/controls/feeds/preferences.svelte.ts";
import type { ItemActions } from "#src/app/controls/items/state.svelte.ts";
import type { MetadataControl } from "#src/app/controls/metadata/control.ts";
import type { QueueHeaderViewModel } from "#src/app/presentation/queue/header/model.ts";
import type { CardScope, ItemCardViewModel } from "#src/app/presentation/queue/items/card.ts";
import { fallbackPage, feedPage, pageId, type QueuePage } from "#src/app/presentation/queue/pages/page.ts";
import type { LibraryView } from "#src/app/services/library/state.svelte.ts";
import { createVisibleMetadata } from "#src/app/services/metadata/visible.svelte.ts";
import { failureMessage } from "#src/app/services/operations/operation.svelte.ts";
import { minute } from "#src/data/duration.ts";
import { feedKey } from "#src/data/models/feed.ts";
import { itemKey } from "#src/data/models/item.ts";

import { createQueueHeaderViewModel } from "./header/model.ts";
import { createItemCardViewModel } from "./items/card.ts";
import { createQueueState } from "./state.svelte.ts";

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
    let now = $state(Date.now());
    let timer: ReturnType<typeof setInterval> | undefined;
    const queue = createQueueState(library, items);
    const followed = $derived(new Set(library.feeds.filter((feed) => feed.status.followed).map((feed) => feedKey(feed.identity))));
    const metadata = createVisibleMetadata(library, details);
    const scope: CardScope = {
        get now() {
            return now;
        },
        get followed() {
            return followed;
        },
        openFeed: (key) => queue.select(feedPage(key)),
    };
    const loading = $derived(library.status.phase === "loading");
    const error = $derived(items.error || failureMessage(feeds.priority) || failureMessage(feeds.category) || (library.status.phase === "failed" ? library.status.message : ""));
    const cleanup = $effect.root(() => {
        $effect(() => {
            if (!loading && !queue.resolved) queue.select(fallbackPage(queue.page));
        });
    });
    const header = createQueueHeaderViewModel(library, feeds, categories, integrations, queue);
    const model: QueueViewModel = {
        header,
        get records() {
            return queue.visible;
        },
        get key() {
            return JSON.stringify([pageId(queue.page), queue.status, queue.search]);
        },
        get error() {
            return error;
        },
        get emptyText() {
            return loading || error || queue.visible.length
                ? ""
                : followed.size
                  ? "No saved videos match the selected filters and search."
                  : "No followed feeds loaded. Load followed feeds to get started.";
        },
        recordKey: (record) => itemKey(record.identity),
        card: (record) => createItemCardViewModel(record, scope, items, queue.selection, metadata),
    };
    return {
        model,
        select: queue.select,
        get activeFeed() {
            return queue.activeFeed;
        },
        get selected() {
            return queue.page;
        },
        start(): void {
            metadata.start();
            timer = setInterval(() => {
                now = Date.now();
            }, minute);
        },
        dispose(): void {
            cleanup();
            metadata.dispose();
            if (timer) clearInterval(timer);
        },
    };
}
