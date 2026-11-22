import type { FeedView, ItemView, LibraryView } from "#src/app/contracts/library.ts";
import type { LibraryRegistry } from "#src/app/contracts/library-provider.ts";
import { setJob } from "#src/app/services/jobs/state.svelte.ts";
import { libraryStorage } from "#src/app/services/storage/connection.ts";
import { subscribeLibraryChanges } from "#src/app/services/storage/notifications.ts";
import { emptyLibrary } from "#src/data/library/collections.ts";
import { createLibrary, type Library } from "#src/data/library/library.ts";
import { sortedCategories } from "#src/data/library/queries/categories.ts";
import { createLibraryState, type LibraryState } from "#src/data/library/state.ts";
import type { AppFeedRecord } from "#src/data/models/feed.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";

export function createLibraryService(registry: LibraryRegistry): LibraryView & { data: Library; refresh(): Promise<void>; dispose(): void } {
    let collections = $state.raw(emptyLibrary());
    let loading = $state(true);
    let error = $state("");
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
        initialization ??= libraryStorage()
            .then((storage) => {
                if (destroyed) return;
                library = createLibraryState(
                    storage,
                    (next) => {
                        collections = next;
                        error = "";
                    },
                    (cause) => {
                        error = cause instanceof Error ? cause.message : "Could not load the library.";
                    },
                    subscribeLibraryChanges,
                );
            })
            .catch((cause) => {
                initialization = undefined;
                throw cause;
            });
        return initialization;
    }

    async function refresh(): Promise<void> {
        loading = true;
        error = "";
        try {
            await initialize();
            await library?.refresh();
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not load the library.";
            throw cause;
        } finally {
            loading = false;
        }
    }
    const data = createLibrary(
        () => collections,
        async () => {
            await initialize();
            if (destroyed) throw new Error("Library is disposed.");
            await library!.ready();
        },
        libraryStorage,
    );
    const cleanup = $effect.root(() => {
        $effect(() => {
            setJob("library", loading ? { label: "Load library" } : null);
        });
    });
    return {
        data,
        refresh,
        dispose() {
            destroyed = true;
            library?.dispose();
            cleanup();
            setJob("library", null);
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
        get loading() {
            return loading;
        },
        get error() {
            return error;
        },
    };
}
