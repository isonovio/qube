<script lang="ts">
    import type { BilibiliUpStatus } from "../../integrations/bilibili/models/feed";
    import CollapsibleSection from "./CollapsibleSection.svelte";
    import CategoryButtons from "./CategoryButtons.svelte";
    import type { FeedCategory } from "../models/category";
    import { priorities, type FeedGroup, type QueueFilter, type UnwatchedCounts } from "../app/queue";

    interface Props { categories: FeedCategory[]; changed: () => Promise<void>; counts: UnwatchedCounts; groups: FeedGroup[]; selected: QueueFilter; select: (filter: QueueFilter) => void }
    let { groups, counts, selected, select, categories, changed }: Props = $props();
    let showAll = $state(false);
    const visiblePriorities = $derived(priorities.filter((priority) => showAll || (counts.priorities.get(priority) ?? 0) > 0));
    const visibleGroups = $derived(groups.map((group) => ({
        ...group, feeds: group.feeds.filter(({ feed }) => showAll || (counts.feeds.get(feed.id) ?? 0) > 0),
    })).filter((group) => group.feeds.length > 0));
    const newFeeds = $derived(visibleGroups.flatMap((group) => group.feeds)
        .filter((record) => (record.preferences as BilibiliUpStatus).videoCursor?.nextPage !== null)
        .toSorted((a, b) => a.feed.type.localeCompare(b.feed.type) || a.feed.metadata.name.localeCompare(b.feed.metadata.name)));
</script>

<nav class="flex flex-col gap-5" aria-label="Video filters">
    <label class="flex items-center gap-2 text-sm">
        <input type="checkbox" role="switch" bind:checked={showAll} />
        Show all filters
    </label>
    {#if showAll || counts.all > 0}
    <button class="flex items-center justify-between gap-2 text-left " aria-pressed={selected.type === "all"} onclick={() => select({ type: "all" })}><span>ALL</span><span class="shrink-0 tabular-nums" aria-label={`${counts.all} unwatched videos`}>{counts.all}</span></button>
    {/if}
    {#if visiblePriorities.length}
    <CollapsibleSection title="Priority">
        <div class="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
            {#each visiblePriorities as priority}
                <button class="flex items-center justify-between gap-2 " aria-label={`${priority === null ? "Unassigned" : `Priority ${priority}`}, ${counts.priorities.get(priority) ?? 0} unwatched videos`} aria-pressed={selected.type === "priority" && selected.priority === priority} onclick={() => select({ type: "priority", priority })}><span>{priority ?? "None"}</span><span class="shrink-0 tabular-nums">{counts.priorities.get(priority) ?? 0}</span></button>
            {/each}
        </div>
    </CollapsibleSection>
    {/if}
    <CollapsibleSection title="Categories">
        <CategoryButtons hideEmpty={!showAll} {categories} {changed} counts={counts.categories} selected={selected.type === "category" ? selected.categoryId : undefined} select={(categoryId) => select({ type: "category", categoryId })} />
    </CollapsibleSection>
    {#if groups.length === 0}<p class="text-sm">Load followed feeds to add creators here.</p>{/if}
    {#each visibleGroups as group (group.priority)}
        <CollapsibleSection title={group.priority === null ? "Unassigned" : `Priority ${group.priority}`}>
            <div class="flex flex-col gap-1">
                {#each group.feeds as { feed } (feed.id)}
                    <button class="flex items-center justify-between gap-2 text-left break-words " aria-pressed={selected.type === "feed" && selected.feedId === feed.id} onclick={() => select({ type: "feed", feedId: feed.id })}><span class="min-w-0">{feed.metadata.name}</span><span class="shrink-0 tabular-nums" aria-label={`${counts.feeds.get(feed.id) ?? 0} unwatched videos`}>{counts.feeds.get(feed.id) ?? 0}</span></button>
                {/each}
            </div>
        </CollapsibleSection>
    {/each}
    <CollapsibleSection title="New">
        {#each newFeeds as { feed } (feed.id)}
            <button class="flex items-center justify-between gap-2 text-left " aria-pressed={selected.type === "feed" && selected.feedId === feed.id} onclick={() => select({ type: "feed", feedId: feed.id })}>
                <span>{feed.metadata.name}</span><span class="tabular-nums">{counts.feeds.get(feed.id) ?? 0}</span>
            </button>
        {/each}
        {#if !newFeeds.length}<p class="text-sm">No unfinished feeds match the sidebar filters.</p>{/if}
    </CollapsibleSection>
</nav>
