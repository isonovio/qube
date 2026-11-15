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
            {#each model.sections as section (section.kind === "filters" ? section.section.id : section.id)}
                {#if section.kind === "categories"}
                    <CollapsibleSection title={section.title} count={section.model.entries.length + (section.model.unassigned ? 1 : 0)}
                        ><CategoryButtons model={section.model} vertical /></CollapsibleSection
                    >
                {:else}
                    <CollapsibleSection title={section.section.title} count={section.section.filters.length}>
                        <div class="grid gap-x-4 gap-y-1" style:grid-template-columns={`repeat(${section.section.columns}, minmax(0, 1fr))`}>
                            {#each section.section.filters as entry (entry.action.id)}<FilterButton {entry} />{/each}
                        </div>
                        {#if !section.section.filters.length && section.section.emptyText}<p class="text-sm">{section.section.emptyText}</p>{/if}
                    </CollapsibleSection>
                {/if}
            {/each}
        </div>
    </div>
</nav>
