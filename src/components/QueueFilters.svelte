<script lang="ts">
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
</script>

<nav class="flex flex-col gap-5" aria-label="Video filters">
    <label class="flex items-center gap-2 text-sm">
        <input type="checkbox" role="switch" bind:checked={showAll} />
        Show all filters
    </label>
    {#if showAll || counts.all > 0}
    <button class="flex items-center justify-between gap-2 text-left aria-pressed:font-bold aria-pressed:underline" aria-pressed={selected.type === "all"} onclick={() => select({ type: "all" })}><span>ALL</span><span class="shrink-0 tabular-nums" aria-label={`${counts.all} unwatched videos`}>{counts.all}</span></button>
    {/if}
    {#if visiblePriorities.length}
    <section class="flex flex-col gap-2" aria-label="Priorities">
        <h2 class="font-bold">Priority</h2>
        <div class="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {#each visiblePriorities as priority}
                <button class="flex items-center justify-between gap-2 aria-pressed:font-bold aria-pressed:underline" aria-label={`${priority === null ? "Unassigned" : `Priority ${priority}`}, ${counts.priorities.get(priority) ?? 0} unwatched videos`} aria-pressed={selected.type === "priority" && selected.priority === priority} onclick={() => select({ type: "priority", priority })}><span>{priority ?? "None"}</span><span class="shrink-0 tabular-nums">{counts.priorities.get(priority) ?? 0}</span></button>
            {/each}
        </div>
    </section>
    {/if}
    <section class="flex flex-col gap-2" aria-label="Category filters">
        <h2 class="font-bold">Categories</h2>
        <CategoryButtons hideEmpty={!showAll} {categories} {changed} counts={counts.categories} selected={selected.type === "category" ? selected.categoryId : undefined} select={(categoryId) => select({ type: "category", categoryId })} />
    </section>
    {#if groups.length === 0}<p class="text-sm">Load followed feeds to add creators here.</p>{/if}
    {#each visibleGroups as group (group.priority)}
        <section class="flex flex-col gap-2">
            <h2 class="font-bold">{group.priority === null ? "Unassigned" : `Priority ${group.priority}`}</h2>
            <div class="flex flex-col gap-1">
                {#each group.feeds as { feed } (feed.id)}
                    <button class="flex items-center justify-between gap-2 text-left break-words aria-pressed:font-bold aria-pressed:underline" aria-pressed={selected.type === "feed" && selected.feedId === feed.id} onclick={() => select({ type: "feed", feedId: feed.id })}><span class="min-w-0">{feed.metadata.name}</span><span class="shrink-0 tabular-nums" aria-label={`${counts.feeds.get(feed.id) ?? 0} unwatched videos`}>{counts.feeds.get(feed.id) ?? 0}</span></button>
                {/each}
            </div>
        </section>
    {/each}
</nav>
