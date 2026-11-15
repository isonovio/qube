import type {
    LibraryItem as AppItemRecord,
    LibraryFeed as AppFeedRecord,
} from "../../../data/models/library.ts";
import type { DataRegistry } from "../../../data/models/provider.ts";
import type { FeedCategory } from "../../../data/models/category.ts";
import {
    loadLibraryItems,
    loadLibraryFeeds,
} from "../../../data/queries/library.ts";
import { loadCategories } from "../../../data/queries/categories.ts";
import { emptyChanges } from "../../../data/storage/changes.ts";
import { libraryStorage, subscribeLibraryChanges } from "../storage/library.ts";
import { setJob } from "../jobs/state.svelte.ts";

export function createLibraryService(registry: DataRegistry) {
    let items = $state.raw<AppItemRecord[]>([]);
    let categories = $state.raw<FeedCategory[]>([]);
    let feeds = $state.raw<AppFeedRecord[]>([]);
    let loading = $state(true);
    let error = $state("");
    let changes = emptyChanges();
    let refreshTail = Promise.resolve();
    const unsubscribe = subscribeLibraryChanges((next) => {
        for (const id of next.itemIds) changes.itemIds.add(id);
        changes.feeds ||= next.feeds;
        changes.categories ||= next.categories;
        void refreshChanges().catch(() => {});
    });
    function refresh(): Promise<void> {
        return refreshChanges(true);
    }

    function refreshChanges(full = false): Promise<void> {
        const next = refreshTail.then(async () => {
            const batch = changes;
            changes = emptyChanges();
            if (
                !full &&
                !batch.itemIds.size &&
                !batch.feeds &&
                !batch.categories
            )
                return;
            if (full) loading = true;
            error = "";
            try {
                const storage = await libraryStorage();
                const [nextItems, nextFeeds, nextCategories] =
                    await Promise.all([
                        full || batch.itemIds.size
                            ? loadLibraryItems(
                                  storage,
                                  registry,
                                  full ? undefined : batch.itemIds,
                              )
                            : null,
                        full || batch.feeds
                            ? loadLibraryFeeds(storage, registry)
                            : null,
                        full || batch.categories
                            ? loadCategories(storage)
                            : null,
                    ]);
                if (destroyed) return;
                if (nextItems) {
                    if (full) items = nextItems;
                    else {
                        const replacements = new Map(
                            nextItems.map((record) => [record.item.id, record]),
                        );
                        items = items
                            .map((record) => {
                                const replacement = replacements.get(
                                    record.item.id,
                                );
                                replacements.delete(record.item.id);
                                return replacement ?? record;
                            })
                            .concat([...replacements.values()]);
                    }
                }
                if (nextFeeds) feeds = nextFeeds;
                if (nextCategories) categories = nextCategories;
            } catch (cause) {
                for (const id of batch.itemIds) changes.itemIds.add(id);
                changes.feeds ||= batch.feeds;
                changes.categories ||= batch.categories;
                error =
                    cause instanceof Error
                        ? cause.message
                        : "Could not load the library.";
                throw cause;
            } finally {
                loading = false;
            }
        });
        refreshTail = next.catch(() => {});
        return next;
    }

    let destroyed = false;
    const cleanup = $effect.root(() => {
        $effect(() => {
            setJob("library", loading ? { label: "Load library" } : null);
        });
    });
    return {
        refresh,
        refreshChanges,
        dispose(): void {
            destroyed = true;
            cleanup();
            unsubscribe();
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
