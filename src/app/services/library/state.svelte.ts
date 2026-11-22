import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import { errorMessage } from "#src/app/services/operations/operation.svelte.ts";
import type { StorageConnection } from "#src/app/services/storage/connection.ts";
import { emptyLibrary } from "#src/data/library/collections.ts";
import { createLibrary, type Library, type LibrarySource } from "#src/data/library/library.ts";
import { sortedCategories } from "#src/data/library/queries/categories.ts";
import { createLibraryState, type LibraryState } from "#src/data/library/state.ts";
import type { AppFeedRecord } from "#src/data/models/feed.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";

import type { LibraryRegistry } from "./registry.ts";

export interface LibraryView {
    readonly items: readonly ItemView[];
    readonly feeds: readonly FeedView[];
    readonly categories: readonly FeedCategory[];
    readonly status: LibraryStatus;
}

// loading covers the first load and every explicit refresh; background updates never enter it.
export type LibraryStatus = { phase: "loading" } | { phase: "ready" } | { phase: "failed"; message: string };

export function createLibraryService(
    registry: LibraryRegistry,
    connection: Pick<StorageConnection, "storage" | "subscribe">,
    jobs: Jobs,
): LibraryView & { data: Library; refresh(): Promise<void>; dispose(): void } {
    let collections = $state.raw(emptyLibrary());
    let status = $state.raw<LibraryStatus>({ phase: "loading" });
    let destroyed = false;
    let library: LibraryState | undefined;
    const itemViews = new WeakMap<AppItemRecord, ItemView>();
    const feedViews = new WeakMap<AppFeedRecord, FeedView>();
    const sourceItems = $derived(collections.items);
    const sourceFeeds = $derived(collections.feeds);
    const items = $derived(
        sourceItems.map((record) => {
            let view = itemViews.get(record);
            if (!view) {
                view = registry.projectItem(record);
                itemViews.set(record, view);
            }
            return view;
        }),
    );
    const feeds = $derived(
        sourceFeeds.map((record) => {
            let view = feedViews.get(record);
            if (!view) {
                view = registry.projectFeed(record);
                feedViews.set(record, view);
            }
            return view;
        }),
    );
    const categories = $derived(sortedCategories(collections));
    let initialization: Promise<void> | undefined;

    function initialize(): Promise<void> {
        initialization ??= connection
            .storage()
            .then((storage) => {
                if (destroyed) return;
                library = createLibraryState(
                    storage,
                    {
                        changed(next) {
                            collections = next;
                            if (status.phase === "failed") status = { phase: "ready" };
                        },
                        failed(cause) {
                            status = failed(cause);
                        },
                    },
                    connection,
                );
            })
            .catch((cause) => {
                initialization = undefined;
                throw cause;
            });
        return initialization;
    }

    function failed(cause: unknown): LibraryStatus {
        return { phase: "failed", message: errorMessage(cause, "Could not load the library.") };
    }

    async function refresh(): Promise<void> {
        status = { phase: "loading" };
        try {
            await initialize();
            await library?.refresh();
            status = { phase: "ready" };
        } catch (cause) {
            status = failed(cause);
            throw cause;
        }
    }
    const source: LibrarySource = {
        get collections() {
            return collections;
        },
        async ready() {
            await initialize();
            if (destroyed) throw new Error("Library is disposed.");
            await library!.ready();
        },
        storage: connection.storage,
    };
    const data = createLibrary(source);
    const cleanup = $effect.root(() => {
        $effect(() => {
            jobs.set("library", status.phase === "loading" ? { label: "Load library" } : null);
        });
    });
    return {
        data,
        refresh,
        dispose() {
            destroyed = true;
            library?.dispose();
            cleanup();
            jobs.set("library", null);
        },
        get items() {
            return items;
        },
        get feeds() {
            return feeds;
        },
        get categories() {
            return categories;
        },
        get status() {
            return status;
        },
    };
}
