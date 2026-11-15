import { setJob } from "../app/jobs.svelte";
import { loadCategories } from "../app/category-operations";
import type { FeedCategory } from "../models/category";
import { loadSavedItems, setItemState, setItemStates, saveVideoSnapshot, type AppItemRecord } from "../app/item-operations";
import { loadSavedFeeds, setFeedPreferences, type AppFeedRecord } from "../app/feed-operations";
import { createMetadataQueue, needsMetadata } from "../app/metadata-queue";
import { emptyChanges } from "../storage/changes";
import { libraryStorage, subscribeLibraryChanges } from "../app/storage";
import type { ItemState } from "../models/item";
import { fetchVideoSnapshot } from "../../integrations/bilibili/adapters/video-details.ts";

export function createLibraryControl() {
    let items = $state.raw<AppItemRecord[]>([]);
    let categories = $state.raw<FeedCategory[]>([]);
    let savingCategory = $state(false);
    let feeds = $state.raw<AppFeedRecord[]>([]);
    let loading = $state(true);
    let error = $state("");
    let pending = $state<string[]>([]);
    let savingPriority = $state(false);
    let changes = emptyChanges();
    let refreshTail = Promise.resolve();
    const unsubscribe = subscribeLibraryChanges((next) => {
        for (const id of next.itemIds) changes.itemIds.add(id);
        changes.feeds ||= next.feeds;
        changes.categories ||= next.categories;
    });
    function refresh(): Promise<void> {
        return refreshChanges(true);
    }

    function refreshChanges(full = false): Promise<void> {
        const next = refreshTail.then(async () => {
            const batch = changes;
            changes = emptyChanges();
            if (!full && !batch.itemIds.size && !batch.feeds && !batch.categories) return;
            if (full) loading = true;
            error = "";
            try {
                const storage = await libraryStorage();
                const [nextItems, nextFeeds, nextCategories] = await Promise.all([
                    full || batch.itemIds.size ? loadSavedItems(storage, full ? undefined : batch.itemIds) : null,
                    full || batch.feeds ? loadSavedFeeds(storage) : null,
                    full || batch.categories ? loadCategories(storage) : null,
                ]);
                if (destroyed) return;
                if (nextItems) {
                    if (full) items = nextItems;
                    else {
                        const replacements = new Map(nextItems.map((record) => [record.item.id, record]));
                        items = items.map((record) => {
                            const replacement = replacements.get(record.item.id);
                            replacements.delete(record.item.id);
                            return replacement ?? record;
                        }).concat([...replacements.values()]);
                    }
                }
                if (nextFeeds) feeds = nextFeeds;
                if (nextCategories) categories = nextCategories;
            } catch (cause) {
                for (const id of batch.itemIds) changes.itemIds.add(id);
                changes.feeds ||= batch.feeds;
                changes.categories ||= batch.categories;
                error = cause instanceof Error ? cause.message : "Could not load the library.";
                throw cause;
            } finally { loading = false; }
        });
        refreshTail = next.catch(() => {});
        return next;
    }

    async function changeItem(id: string, operation: () => Promise<unknown>): Promise<void> {
        if (pending.includes(id)) return;
        pending = [...pending, id];
        error = "";
        try { await operation(); await refreshChanges(); }
        catch (cause) { error = cause instanceof Error ? cause.message : "Could not update video."; }
        finally { pending = pending.filter((itemId) => itemId !== id); }
    }

    async function update(id: string, state: ItemState): Promise<void> {
        await changeItem(id, async () => setItemState(await libraryStorage(), id, state));
    }

    async function updateMany(ids: string[], state: ItemState): Promise<void> {
        if (pending.length) throw new Error("Wait for the current item update to finish.");
        pending = [...ids];
        const changedIds = new Set(ids);
        error = "";
        try {
            await setItemStates(await libraryStorage(), ids, state);
            await refreshChanges();
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not update selected videos.";
            throw cause;
        } finally { pending = pending.filter((id) => !changedIds.has(id)); }
    }

    let destroyed = false;
    function dispose(): void { cleanup(); destroyed = true; unsubscribe(); setJob("library", null); setJob("details", null); }
    const cleanup = $effect.root(() => { $effect(() => { setJob("library", loading ? { label: "Load library" } : null); }); });
    const ensureMetadata = createMetadataQueue(async (record) => {
        if (destroyed) return;
        const storage = await libraryStorage();
        const current = await storage.read((access) => access.loadItemRecord(record.item.id)) as AppItemRecord | null;
        if (!current || !needsMetadata(current)) return;
        setJob("details", { label: `Load details: ${current.item.metadata.title}` });
        try {
            await saveVideoSnapshot(storage, await fetchVideoSnapshot(current.item.bvid));
            if (!destroyed) await refreshChanges();
        } finally { setJob("details", null); }
    });

    async function assignPriority(feedId: string, priority: number | null): Promise<void> {
        if (savingPriority) return;
        savingPriority = true;
        error = "";
        try {
            await setFeedPreferences(await libraryStorage(), { feedId, priority });
            await refreshChanges();
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not update priority."; }
        finally { savingPriority = false; }
    }

    async function assignCategory(feedId: string, categoryId: string | null): Promise<void> {
        if (savingCategory) return;
        savingCategory = true;
        error = "";
        try {
            await setFeedPreferences(await libraryStorage(), { feedId, categoryId });
            await refreshChanges();
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not assign category."; }
        finally { savingCategory = false; }
    }


    return { refresh, refreshChanges, update, updateMany, assignPriority, assignCategory, ensureMetadata, dispose,
        get items() { return items; },
        get feeds() { return feeds; },
        get categories() { return categories; },
        get loading() { return loading; },
        get error() { return error; },
        get pending() { return pending; },
        get savingPriority() { return savingPriority; },
        get savingCategory() { return savingCategory; },
    };
}
