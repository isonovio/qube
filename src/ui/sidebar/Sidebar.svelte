<script lang="ts">
    import type { SidebarModel } from "../../app/contracts/sidebar";
    import Control from "../shared/Control.svelte";
    import FilterButton from "../shared/FilterButton.svelte";
    import CategoryButtons from "../shared/CategoryButtons.svelte";
    import CollapsibleSection from "../shared/CollapsibleSection.svelte";
    interface Props {
        model: SidebarModel;
    }
    let { model }: Props = $props();
</script>

<nav class="flex h-full min-h-0 flex-col" aria-label="Video filters">
    <div class="shrink-0 p-3 pb-5"><Control control={model.toggle} /></div>
    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
        <div class="flex flex-col gap-5">
            {#if model.all}<FilterButton entry={model.all} />{/if}
            {#if model.emptyText}<p class="text-sm">{model.emptyText}</p>{/if}
            {#each model.groups as group (group.kind === "filters" ? group.group.id : group.id)}
                {#if group.kind === "categories"}
                    <CollapsibleSection title={group.title} count={group.model.entries.length + (group.model.unassigned ? 1 : 0)}
                        ><CategoryButtons model={group.model} vertical /></CollapsibleSection
                    >
                {:else}
                    <CollapsibleSection title={group.group.title} count={group.group.filters.length}>
                        <div class="grid gap-x-4 gap-y-1" style:grid-template-columns={`repeat(${group.group.columns}, minmax(0, 1fr))`}>
                            {#each group.group.filters as entry (entry.action.id)}<FilterButton {entry} />{/each}
                        </div>
                        {#if !group.group.filters.length && group.group.emptyText}<p class="text-sm">{group.group.emptyText}</p>{/if}
                    </CollapsibleSection>
                {/if}
            {/each}
        </div>
    </div>
</nav>
