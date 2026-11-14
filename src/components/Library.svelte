<script lang="ts">
    import CategoryButtons from "./CategoryButtons.svelte";
    import { loadCategories } from "../app/category-operations";
    import type { FeedCategory } from "../models/category";
    import { loadSavedItems, setItemState, setItemStates, saveVideoSnapshot, type AppItemRecord } from "../app/item-operations";
    import { loadSavedFeeds, setFeedPreferences, type AppFeedRecord } from "../app/feed-operations";
    import { filterFeeds, filterItems, groupFeeds, countStatuses, countUnwatched, priorities, type QueueFilter, type StatusFilter } from "../app/queue";
    import { createMetadataQueue } from "../app/metadata-queue";
    import { onDestroy } from "svelte";
    import { libraryStorage } from "../app/storage";
    import type { ItemState } from "../models/item";
    import { fetchVideo } from "../../integrations/bilibili/api/video";
    import { videoSnapshot } from "../../integrations/bilibili/api/video-snapshot";
    import QueueFilters from "./QueueFilters.svelte";
    import QueueItems from "./QueueItems.svelte";
    import LibraryControls from "./LibraryControls.svelte";
    import FeedVideoControls from "./FeedVideoControls.svelte";

    let items = $state<AppItemRecord[]>([]);
    let categories = $state<FeedCategory[]>([]);
    let savingCategory = $state(false);
    let feeds = $state<AppFeedRecord[]>([]);
    let selected = $state<QueueFilter>({ type: "all" });
    let status = $state<StatusFilter>("unwatched");
    let loading = $state(true);
    let error = $state("");
    let pending = $state<string[]>([]);
    let savingPriority = $state(false);
    let syncing = $state(false);
    let request = 0;
    const followedFeedIds = $derived(new Set(feeds.filter((record) => record.preferences.followed).map((record) => record.feed.id)));
    const groups = $derived(groupFeeds(feeds));
    const sidebarCounts = $derived(countUnwatched(items, feeds));
    const counts = $derived(countStatuses(filterItems(items, feeds, selected, "all")));
    const visible = $derived(filterItems(items, feeds, selected, status));
    const categoryFeeds = $derived(selected.type === "category" ? filterFeeds(feeds, selected).toSorted((a, b) =>
        a.feed.type.localeCompare(b.feed.type) || a.feed.metadata.name.localeCompare(b.feed.metadata.name) || a.feed.id.localeCompare(b.feed.id)) : []);
    const activeFeed = $derived(selected.type === "feed" ? feeds.find(({ feed, preferences }) => preferences.followed && selected.type === "feed" && feed.id === selected.feedId) : undefined);
    const title = $derived(activeFeed?.feed.metadata.name ?? (selected.type === "priority" ? selected.priority === null ? "Unassigned" : `Priority ${selected.priority}` : selected.type === "category" ? categories.find((category) => selected.type === "category" && category.id === selected.categoryId)?.name ?? "Unassigned" : "All followed feeds"));

    async function refresh(): Promise<void> {
        const current = ++request;
        loading = true;
        error = "";
        try {
            const storage = await libraryStorage();
            const [nextItems, nextFeeds, nextCategories] = await Promise.all([loadSavedItems(storage), loadSavedFeeds(storage), loadCategories(storage)]);
            if (current === request) {
                items = nextItems;
                feeds = nextFeeds;
                categories = nextCategories;
                if (selected.type === "category" && selected.categoryId !== null && !nextCategories.some((category) => selected.type === "category" && category.id === selected.categoryId)) selected = { type: "category", categoryId: null };
                if (selected.type === "feed" && !nextFeeds.some(({ feed, preferences }) => preferences.followed && selected.type === "feed" && feed.id === selected.feedId)) selected = { type: "all" };
            }
        } catch (cause) {
            if (current === request) error = cause instanceof Error ? cause.message : "Could not load the library.";
        } finally { if (current === request) loading = false; }
    }

    async function changeItem(id: string, operation: () => Promise<unknown>): Promise<void> {
        if (pending.includes(id)) return;
        pending = [...pending, id];
        error = "";
        try { await operation(); await refresh(); }
        catch (cause) { error = cause instanceof Error ? cause.message : "Could not update video."; }
        finally { pending = pending.filter((itemId) => itemId !== id); }
    }

    async function update(id: string, state: ItemState): Promise<void> {
        await changeItem(id, async () => setItemState(await libraryStorage(), id, state));
    }

    async function updateMany(ids: string[], state: ItemState): Promise<void> {
        if (pending.length) throw new Error("Wait for the current item update to finish.");
        pending = [...ids];
        error = "";
        try {
            await setItemStates(await libraryStorage(), ids, state);
            await refresh();
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not update selected videos.";
            throw cause;
        } finally { pending = pending.filter((id) => !ids.includes(id)); }
    }

    let destroyed = false;
    onDestroy(() => { destroyed = true; });
    const ensureMetadata = createMetadataQueue(async (record) => {
        if (destroyed) return;
        const storage = await libraryStorage();
        const current = await storage.read((access) => access.loadItemRecord(record.item.id)) as AppItemRecord | null;
        if (!current || (current.item.metadata.thumbnailUrl && current.item.metadata.publishedAt !== null && current.item.partsComplete)) return;
        const started = Date.now();
        const metadata = await fetchVideo(current.item.bvid);
        await saveVideoSnapshot(storage, videoSnapshot(metadata, started));
        if (!destroyed) await refresh();
    });

    async function assignPriority(feedId: string, priority: number | null): Promise<void> {
        if (savingPriority) return;
        savingPriority = true;
        error = "";
        try {
            await setFeedPreferences(await libraryStorage(), { feedId, priority });
            await refresh();
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not update priority."; }
        finally { savingPriority = false; }
    }

    async function assignCategory(feedId: string, categoryId: string | null): Promise<void> {
        if (savingCategory) return;
        savingCategory = true;
        error = "";
        try {
            await setFeedPreferences(await libraryStorage(), { feedId, categoryId });
            await refresh();
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not assign category."; }
        finally { savingCategory = false; }
    }

    $effect(() => { void refresh(); });
</script>

<div class="flex h-dvh flex-col overflow-hidden font-sans">
    <header class="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b p-4">
        <h1 class="text-xl font-bold">Qube</h1>
        <div class="flex flex-wrap items-start gap-2">
            <LibraryControls changed={refresh} bind:busy={syncing} />
            <button class="rounded border px-3 py-2" disabled={loading} onclick={refresh}>Refresh library</button>
        </div>
    </header>
    <div class="grid min-h-0 flex-1 grid-cols-[10rem_minmax(0,1fr)] sm:grid-cols-[15rem_minmax(0,1fr)]">
        <aside class="overflow-y-auto overscroll-contain border-r p-3"><QueueFilters {groups} {categories} changed={refresh} counts={sidebarCounts} selected={selected} select={(filter) => selected = filter} /></aside>
        <main class="min-w-0 overflow-y-auto overscroll-contain p-4">
            <div class="flex flex-col gap-4">
            <div class="flex items-center gap-4 overflow-x-auto">
                <h2 class="shrink-0 text-xl font-bold">
                    {#if activeFeed}<a class="hover:underline" href={activeFeed.feed.metadata.url} target="_blank" rel="noreferrer">{title}</a>
                    {:else}{title}{/if}
                </h2>
            {#if activeFeed}
                <div class="flex shrink-0 items-center gap-2" role="group" aria-label="Assign feed priority">
                    <span>Priority</span>
                    {#each priorities as priority}
                        <button class="rounded border px-3 py-2 aria-pressed:font-bold aria-pressed:underline" aria-label={priority === null ? "Clear priority" : `Assign priority ${priority}`} aria-pressed={activeFeed.preferences.priority === priority} disabled={savingPriority} onclick={() => activeFeed && assignPriority(activeFeed.feed.id, priority)}>{priority ?? "None"}</button>
                    {/each}
                </div>
            {/if}
            </div>
            {#if activeFeed}
                <CategoryButtons {categories} changed={refresh} selected={activeFeed.preferences.categoryId} busy={savingCategory} select={(categoryId) => activeFeed && assignCategory(activeFeed.feed.id, categoryId)} />
                {#key activeFeed.feed.id}
                    <FeedVideoControls feed={activeFeed.feed} status={activeFeed.preferences} changed={refresh} bind:busy={syncing} />
                {/key}
            {/if}
            {#if selected.type === "category"}
                <section class="flex flex-col gap-2" aria-label="Feeds in this category">
                    <h3 class="font-bold">Feeds ({categoryFeeds.length})</h3>
                    <div class="flex flex-wrap gap-2">
                        {#each categoryFeeds as { feed } (feed.id)}
                            <button class="rounded border px-3 py-2" onclick={() => selected = { type: "feed", feedId: feed.id }}>{feed.metadata.name}</button>
                        {/each}
                    </div>
                    {#if categoryFeeds.length === 0}<p>No followed feeds in this category.</p>{/if}
                </section>
            {/if}
            <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Watch status">
                {#each ["all", "unwatched", "watch_later", "watched", "ignored"] as choice}
                    <button class="rounded border px-3 py-2 capitalize aria-pressed:font-bold aria-pressed:underline" aria-pressed={status === choice} onclick={() => status = choice as StatusFilter}>{choice.replace("_", " ")} ({counts[choice as StatusFilter]})</button>
                {/each}
                {#if loading}<span role="status">Loading…</span>{/if}
            </div>
            {#if error}<p role="alert">{error}</p>{/if}
            {#key JSON.stringify([selected, status])}
                <QueueItems records={visible} {followedFeedIds} {pending} {update} {updateMany} {ensureMetadata} selectFeed={(feedId) => selected = { type: "feed", feedId }} />
            {/key}
            {#if !loading && !error && visible.length === 0}<p>{followedFeedIds.size === 0 ? "No followed feeds loaded. Load followed feeds to get started." : "No saved videos from these followed feeds match the selected status."}</p>{/if}
            </div>
        </main>
    </div>
</div>
