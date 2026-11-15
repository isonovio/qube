<script lang="ts">
    import type { BilibiliUpStatus } from "../../integrations/bilibili/models/feed";
    import FilterButton from "./FilterButton.svelte";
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
    <FilterButton label="ALL" count={counts.all} selected={selected.type === "all"} select={() => select({ type: "all" })} />
    {/if}
    {#if visiblePriorities.length}
    <CollapsibleSection title="Priority">
        <div class="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
            {#each visiblePriorities as priority}
                <FilterButton label={String(priority ?? "None")} accessibleLabel={priority === null ? "Unassigned" : `Priority ${priority}`} count={counts.priorities.get(priority) ?? 0} selected={selected.type === "priority" && selected.priority === priority} select={() => select({ type: "priority", priority })} />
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
                    <FilterButton label={feed.metadata.name} count={counts.feeds.get(feed.id) ?? 0} selected={selected.type === "feed" && selected.feedId === feed.id} select={() => select({ type: "feed", feedId: feed.id })} />
                {/each}
            </div>
        </CollapsibleSection>
    {/each}
    <CollapsibleSection title="New">
        {#each newFeeds as { feed } (feed.id)}
            <FilterButton label={feed.metadata.name} count={counts.feeds.get(feed.id) ?? 0} selected={selected.type === "feed" && selected.feedId === feed.id} select={() => select({ type: "feed", feedId: feed.id })} />
        {/each}
        {#if !newFeeds.length}<p class="text-sm">No unfinished feeds match the sidebar filters.</p>{/if}
    </CollapsibleSection>
</nav>
