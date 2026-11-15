<script lang="ts">
    import Section from "./Section.svelte";
    import ActiveJobs from "./ActiveJobs.svelte";
    import { setJob } from "../app/jobs.svelte";
    import BackupControls from "./BackupControls.svelte";
    import CategoryButtons from "./CategoryButtons.svelte";
    import { loadCategories } from "../app/category-operations";
    import type { FeedCategory } from "../models/category";
    import { loadSavedItems, setItemState, setItemStates, saveVideoSnapshot, type AppItemRecord } from "../app/item-operations";
    import { loadSavedFeeds, setFeedPreferences, type AppFeedRecord } from "../app/feed-operations";
    import { filterFeeds, filterItems, groupFeeds, countStatuses, countUnwatched, priorities, type QueueFilter, type StatusFilter } from "../app/queue";
    import { createMetadataQueue, needsMetadata } from "../app/metadata-queue";
    import { onDestroy } from "svelte";
    import { emptyChanges } from "../storage/changes";
    import { libraryStorage, subscribeLibraryChanges } from "../app/storage";
    import type { ItemState } from "../models/item";
    import { fetchVideo } from "../../integrations/bilibili/api/video";
    import { videoSnapshot } from "../../integrations/bilibili/api/video-snapshot";
    import QueueFilters from "./QueueFilters.svelte";
    import QueueItems from "./QueueItems.svelte";
    import LibraryControls from "./LibraryControls.svelte";
    import FeedVideoControls from "./FeedVideoControls.svelte";

    let items = $state.raw<AppItemRecord[]>([]);
    let categories = $state.raw<FeedCategory[]>([]);
    let savingCategory = $state(false);
    let feeds = $state.raw<AppFeedRecord[]>([]);
    let selected = $state<QueueFilter>({ type: "all" });
    let status = $state<StatusFilter>("unwatched");
    let search = $state("");
    let loading = $state(true);
    let error = $state("");
    let pending = $state<string[]>([]);
    let savingPriority = $state(false);
    let syncing = $state(false);
    let scrollElement = $state<HTMLElement | null>(null);
    let changes = emptyChanges();
    let refreshTail = Promise.resolve();
    const unsubscribe = subscribeLibraryChanges((next) => {
        for (const id of next.itemIds) changes.itemIds.add(id);
        changes.feeds ||= next.feeds;
        changes.categories ||= next.categories;
    });
    const followedFeedIds = $derived(new Set(feeds.filter((record) => record.preferences.followed).map((record) => record.feed.id)));
    const groups = $derived(groupFeeds(feeds));
    const sidebarCounts = $derived(countUnwatched(items, feeds));
    const scoped = $derived(filterItems(items, feeds, selected, "all"));
    const matches = $derived(search === "" ? scoped : scoped.filter((record) => record.item.metadata.title.includes(search)));
    const counts = $derived(countStatuses(matches));
    const visible = $derived(status === "all" ? matches : matches.filter((record) => record.status.state === status));
    const categoryFeeds = $derived(selected.type === "category" ? filterFeeds(feeds, selected).toSorted((a, b) =>
        a.feed.type.localeCompare(b.feed.type) || a.feed.metadata.name.localeCompare(b.feed.metadata.name) || a.feed.id.localeCompare(b.feed.id)) : []);
    const activeFeed = $derived(selected.type === "feed" ? feeds.find(({ feed, preferences }) => preferences.followed && selected.type === "feed" && feed.id === selected.feedId) : undefined);
    const title = $derived(activeFeed?.feed.metadata.name ?? (selected.type === "priority" ? selected.priority === null ? "Unassigned" : `Priority ${selected.priority}` : selected.type === "category" ? categories.find((category) => selected.type === "category" && category.id === selected.categoryId)?.name ?? "Unassigned" : "All followed feeds"));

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
                if (selected.type === "category" && selected.categoryId !== null && !categories.some((category) => selected.type === "category" && category.id === selected.categoryId)) selected = { type: "category", categoryId: null };
                if (selected.type === "feed" && !feeds.some(({ feed, preferences }) => preferences.followed && selected.type === "feed" && feed.id === selected.feedId)) selected = { type: "all" };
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
    onDestroy(() => { destroyed = true; unsubscribe(); setJob("library", null); setJob("details", null); });
    $effect(() => { setJob("library", loading ? { label: "Load library" } : null); });
    const ensureMetadata = createMetadataQueue(async (record) => {
        if (destroyed) return;
        const storage = await libraryStorage();
        const current = await storage.read((access) => access.loadItemRecord(record.item.id)) as AppItemRecord | null;
        if (!current || !needsMetadata(current)) return;
        const started = Date.now();
        setJob("details", { label: `Load details: ${current.item.metadata.title}` });
        try {
            const metadata = await fetchVideo(current.item.bvid);
            await saveVideoSnapshot(storage, videoSnapshot(metadata, started));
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

    $effect(() => { void refresh().catch(() => {}); });
</script>

<div class="flex h-dvh flex-col overflow-hidden font-sans">
    <header class="dashboard-header shrink-0 border-b p-4">
        <div class="section-stack">
            <Section kind="title"><h1>Qube</h1></Section>
            <Section label="Library controls">
                <h2>Library</h2>
                <button disabled={loading} onclick={() => { void refresh().catch(() => {}); }}>Refresh</button>
            </Section>
            <BackupControls />
            <LibraryControls changed={() => refreshChanges()} bind:busy={syncing} />
        </div>
        <div class="relative min-w-0"><ActiveJobs /></div>
    </header>
    <div class="grid min-h-0 flex-1 grid-cols-[10rem_minmax(0,1fr)] sm:grid-cols-[15rem_minmax(0,1fr)]">
        <aside class="overflow-y-auto overscroll-contain border-r p-3"><QueueFilters {groups} {categories} changed={() => refreshChanges()} counts={sidebarCounts} selected={selected} select={(filter) => selected = filter} /></aside>
        <main bind:this={scrollElement} class="min-w-0 overflow-y-auto overscroll-contain p-4">
            <div class="section-stack">
            <Section kind="title" class="pl-2 pb-3">
                <h2>
                    {#if activeFeed}<a href={activeFeed.feed.metadata.url} target="_blank" rel="noreferrer">{title}</a>
                    {:else}{title}{/if}
                </h2>
            {#if activeFeed}
                <div class="control-row" role="group" aria-label="Assign feed priority">
                    <span>Priority</span>
                    {#each priorities as priority}
                        <button  aria-label={priority === null ? "Clear priority" : `Assign priority ${priority}`} aria-pressed={activeFeed.preferences.priority === priority} disabled={savingPriority} onclick={() => activeFeed && assignPriority(activeFeed.feed.id, priority)}>{priority ?? "None"}</button>
                    {/each}
                </div>
            {/if}
            </Section>
            {#if activeFeed}
                <CategoryButtons {categories} changed={() => refreshChanges()} selected={activeFeed.preferences.categoryId} busy={savingCategory} select={(categoryId) => activeFeed && assignCategory(activeFeed.feed.id, categoryId)} />
                {#key activeFeed.feed.id}
                    <FeedVideoControls feed={activeFeed.feed} status={activeFeed.preferences} changed={() => refreshChanges()} bind:busy={syncing} />
                {/key}
            {/if}
            {#if selected.type === "category"}
                <Section label="Feeds in this category">
                    <h3>Feeds ({categoryFeeds.length})</h3>
                    <div class="control-row">
                        {#each categoryFeeds as { feed } (feed.id)}
                            <button onclick={() => selected = { type: "feed", feedId: feed.id }}>{feed.metadata.name}</button>
                        {/each}
                    </div>
                    {#if categoryFeeds.length === 0}<p>No followed feeds in this category.</p>{/if}
                </Section>
            {/if}
            <Section label="Queue search">
                <label class="flex min-w-0 flex-1 items-center gap-2">Search
                    <input class="control-input flex-1" type="search" bind:value={search}
                        placeholder="Exact substring in title" aria-label="Search video titles" title="Case-sensitive literal substring match" />
                </label>
                {#if search}<button onclick={() => search = ""}>Clear</button>{/if}
            </Section>
            <Section label="Watch status">
                {#each ["all", "unwatched", "watch_later", "watched", "ignored"] as choice}
                    <button class="capitalize " aria-pressed={status === choice} onclick={() => status = choice as StatusFilter}>{choice.replace("_", " ")} ({counts[choice as StatusFilter]})</button>
                {/each}
                {#if loading}<span role="status">Loading…</span>{/if}
            </Section>
            {#if error}<p role="alert">{error}</p>{/if}
            {#key JSON.stringify([selected, status, search])}
                <QueueItems {scrollElement} records={visible} {followedFeedIds} {pending} {update} {updateMany} {ensureMetadata} selectFeed={(feedId) => selected = { type: "feed", feedId }} />
            {/key}
            {#if !loading && !error && visible.length === 0}<p>{followedFeedIds.size === 0 ? "No followed feeds loaded. Load followed feeds to get started." : "No saved videos match the selected filters and search."}</p>{/if}
            </div>
        </main>
    </div>
</div>
