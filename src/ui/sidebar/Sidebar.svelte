<script lang="ts">
    import type { SidebarViewModel } from "#src/app/presentation/sidebar/model.svelte.ts";
    import CollapsibleSection from "#src/ui/shared/CollapsibleSection.svelte";
    import Control from "#src/ui/shared/Control.svelte";
    import ControlGroup from "#src/ui/shared/ControlGroup.svelte";
    import FilterButton from "#src/ui/shared/FilterButton.svelte";
    interface Props {
        model: SidebarViewModel;
    }
    let { model }: Props = $props();
</script>

<nav class="flex h-full min-h-0 flex-col" aria-label="Video filters">
    <div class="shrink-0 p-3 pb-5"><Control control={model.toggle} /></div>
    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
        <div class="flex flex-col gap-5">
            {#each model.entries as entry (entry.kind === "filter" ? entry.entry.action.id : entry.group.id)}
                {#if entry.kind === "filter"}
                    <FilterButton entry={entry.entry} />
                {:else}
                    <CollapsibleSection title={entry.group.title} count={entry.group.filters.length}>
                        <div class="flex w-full min-w-0 flex-col gap-2">
                            <div class="grid gap-x-4 gap-y-1" style:grid-template-columns={`repeat(${entry.group.columns ?? 1}, minmax(0, 1fr))`}>
                                {#each entry.group.filters as filter (filter.action.id)}<FilterButton entry={filter} />{/each}
                            </div>
                            {#each entry.group.controls ?? [] as group (group.id)}<ControlGroup {group} />{/each}
                            {#if !entry.group.filters.length && entry.group.emptyText}<p class="text-sm">{entry.group.emptyText}</p>{/if}
                        </div>
                    </CollapsibleSection>
                {/if}
            {/each}
            {#if model.emptyText}<p class="text-sm">{model.emptyText}</p>{/if}
        </div>
    </div>
</nav>
