<script lang="ts">
    import { priorities, type FeedGroup, type QueueFilter } from "../app/queue";

    interface Props { groups: FeedGroup[]; selected: QueueFilter; select: (filter: QueueFilter) => void }
    let { groups, selected, select }: Props = $props();
</script>

<nav class="flex flex-col gap-5" aria-label="Video filters">
    <button class="rounded border px-3 py-2 text-left aria-pressed:font-bold aria-pressed:underline" aria-pressed={selected.type === "all"} onclick={() => select({ type: "all" })}>ALL</button>
    <section class="flex flex-col gap-2" aria-label="Priorities">
        <h2 class="font-bold">Priority</h2>
        <div class="grid grid-cols-4 gap-1">
            {#each priorities as priority}
                <button class="rounded border px-3 py-2 aria-pressed:font-bold aria-pressed:underline" aria-label={`Priority ${priority}`} aria-pressed={selected.type === "priority" && selected.priority === priority} onclick={() => select({ type: "priority", priority })}>{priority}</button>
            {/each}
        </div>
    </section>
    {#if groups.length === 0}<p class="text-sm">Load followed feeds to add creators here.</p>{/if}
    {#each groups as group (group.priority)}
        <section class="flex flex-col gap-2">
            <h2 class="font-bold">{group.priority === null ? "Unassigned" : `Priority ${group.priority}`}</h2>
            <div class="flex flex-col gap-1">
                {#each group.feeds as { feed } (feed.id)}
                    <button class="rounded border px-3 py-2 text-left break-words aria-pressed:font-bold aria-pressed:underline" aria-pressed={selected.type === "feed" && selected.feedId === feed.id} onclick={() => select({ type: "feed", feedId: feed.id })}>{feed.metadata.name}</button>
                {/each}
            </div>
        </section>
    {/each}
</nav>
