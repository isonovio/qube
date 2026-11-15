<script lang="ts">
    import type { SidebarModel } from "../../app/contracts/sidebar";
    import Control from "../shared/Control.svelte";
    import FilterButton from "../shared/FilterButton.svelte";
    import CategoryButtons from "../shared/CategoryButtons.svelte";
    import CollapsibleSection from "../shared/CollapsibleSection.svelte";
    interface Props { model: SidebarModel }
    let { model }: Props = $props();
</script>

<nav class="flex flex-col gap-5" aria-label="Video filters">
    <Control control={model.toggle} />
    {#if model.all}<FilterButton entry={model.all} />{/if}
    {#if model.emptyText}<p class="text-sm">{model.emptyText}</p>{/if}
    {#each model.sections as section (section.kind === "filters" ? section.section.id : section.id)}
        {#if section.kind === "categories"}
            <CollapsibleSection title={section.title}><CategoryButtons model={section.model} vertical /></CollapsibleSection>
        {:else}
            <CollapsibleSection title={section.section.title}>
                <div class="grid gap-x-4 gap-y-1" style:grid-template-columns={`repeat(${section.section.columns}, minmax(0, 1fr))`}>
                    {#each section.section.filters as entry (entry.action.id)}<FilterButton {entry} />{/each}
                </div>
                {#if !section.section.filters.length && section.section.emptyText}<p class="text-sm">{section.section.emptyText}</p>{/if}
            </CollapsibleSection>
        {/if}
    {/each}
</nav>
