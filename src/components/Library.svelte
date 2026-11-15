<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import { createLibraryControl } from "../controls/library.svelte";
    import { filterFeeds, filterItems, groupFeeds, countStatuses, countUnwatched, priorities, type QueueFilter, type StatusFilter } from "../app/queue";
    import Section from "./Section.svelte";
    import ActiveJobs from "./ActiveJobs.svelte";
    import BackupControls from "./BackupControls.svelte";
    import CategoryButtons from "./CategoryButtons.svelte";
    import QueueFilters from "./QueueFilters.svelte";
    import QueueItems from "./QueueItems.svelte";
    import LibraryControls from "./LibraryControls.svelte";
    import FeedVideoControls from "./FeedVideoControls.svelte";

    const library = createLibraryControl();
    let selected = $state<QueueFilter>({ type: "all" });
    let status = $state<StatusFilter>("unwatched");
    let search = $state("");
    let syncing = $state(false);
    let scrollElement = $state<HTMLElement | null>(null);
    const followedFeedIds = $derived(new Set(library.feeds.filter((record) => record.preferences.followed).map((record) => record.feed.id)));
    const groups = $derived(groupFeeds(library.feeds));
    const sidebarCounts = $derived(countUnwatched(library.items, library.feeds));
    const scoped = $derived(filterItems(library.items, library.feeds, selected, "all"));
    const matches = $derived(search === "" ? scoped : scoped.filter((record) => record.item.metadata.title.includes(search)));
    const counts = $derived(countStatuses(matches));
    const visible = $derived(status === "all" ? matches : matches.filter((record) => record.status.state === status));
    const categoryFeeds = $derived(selected.type === "category" ? filterFeeds(library.feeds, selected).toSorted((a, b) =>
        a.feed.type.localeCompare(b.feed.type) || a.feed.metadata.name.localeCompare(b.feed.metadata.name) || a.feed.id.localeCompare(b.feed.id)) : []);
    const activeFeed = $derived(selected.type === "feed" ? library.feeds.find(({ feed, preferences }) => preferences.followed && selected.type === "feed" && feed.id === selected.feedId) : undefined);
    const title = $derived(activeFeed?.feed.metadata.name ?? (selected.type === "priority" ? selected.priority === null ? "Unassigned" : `Priority ${selected.priority}` : selected.type === "category" ? library.categories.find((category) => selected.type === "category" && category.id === selected.categoryId)?.name ?? "Unassigned" : "All followed feeds"));

    onMount(() => { void library.refresh().catch(() => {}); });
    onDestroy(library.dispose);
    $effect(() => {
        if (selected.type === "category" && selected.categoryId !== null && !library.categories.some((category) => selected.type === "category" && category.id === selected.categoryId)) selected = { type: "category", categoryId: null };
        if (selected.type === "feed" && !library.feeds.some(({ feed, preferences }) => preferences.followed && selected.type === "feed" && feed.id === selected.feedId)) selected = { type: "all" };
    });
</script>

<div class="flex h-dvh flex-col overflow-hidden font-sans">
    <header class="dashboard-header shrink-0 border-b p-4">
        <div class="section-stack">
            <Section kind="title"><h1>Qube</h1></Section>
            <Section label="Library controls">
                <h2>Library</h2>
                <button disabled={library.loading} onclick={() => { void library.refresh().catch(() => {}); }}>Refresh</button>
            </Section>
            <BackupControls />
            <LibraryControls changed={() => library.refreshChanges()} bind:busy={syncing} />
        </div>
        <div class="relative min-w-0"><ActiveJobs /></div>
    </header>
    <div class="grid min-h-0 flex-1 grid-cols-[10rem_minmax(0,1fr)] sm:grid-cols-[15rem_minmax(0,1fr)]">
        <aside class="overflow-y-auto overscroll-contain border-r p-3"><QueueFilters {groups} categories={library.categories} changed={() => library.refreshChanges()} counts={sidebarCounts} selected={selected} select={(filter) => selected = filter} /></aside>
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
                        <button  aria-label={priority === null ? "Clear priority" : `Assign priority ${priority}`} aria-pressed={activeFeed.preferences.priority === priority} disabled={library.savingPriority} onclick={() => activeFeed && library.assignPriority(activeFeed.feed.id, priority)}>{priority ?? "None"}</button>
                    {/each}
                </div>
            {/if}
            </Section>
            {#if activeFeed}
                <CategoryButtons categories={library.categories} changed={() => library.refreshChanges()} selected={activeFeed.preferences.categoryId} busy={library.savingCategory} select={(categoryId) => activeFeed && library.assignCategory(activeFeed.feed.id, categoryId)} />
                {#key activeFeed.feed.id}
                    <FeedVideoControls feed={activeFeed.feed} status={activeFeed.preferences} changed={() => library.refreshChanges()} bind:busy={syncing} />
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
                {#if library.loading}<span role="status">Loading…</span>{/if}
            </Section>
            {#if library.error}<p role="alert">{library.error}</p>{/if}
            {#key JSON.stringify([selected, status, search])}
                <QueueItems {scrollElement} records={visible} {followedFeedIds} pending={library.pending} update={library.update} updateMany={library.updateMany} ensureMetadata={library.ensureMetadata} selectFeed={(feedId) => selected = { type: "feed", feedId }} />
            {/key}
            {#if !library.loading && !library.error && visible.length === 0}<p>{followedFeedIds.size === 0 ? "No followed feeds loaded. Load followed feeds to get started." : "No saved videos match the selected filters and search."}</p>{/if}
            </div>
        </main>
    </div>
</div>
