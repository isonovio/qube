<script lang="ts">
    import type { QueueModel } from "../../../app/contracts/queue";
    import Section from "../../shared/Section.svelte";
    import ControlGroup from "../../shared/ControlGroup.svelte";
    import Control from "../../shared/Control.svelte";
    import CategoryButtons from "../../shared/CategoryButtons.svelte";
    interface Props {
        model: QueueModel;
    }
    let { model }: Props = $props();
</script>

<div class="section-stack">
    <Section kind="title" class="pl-2 pb-3">
        {#if model.thumbnailUrl}<img src={model.thumbnailUrl} alt="" class="size-10 shrink-0 rounded-full object-cover" />{/if}
        <h2>
            {#if model.url}<a href={model.url} target="_blank" rel="noreferrer">{model.title}</a>{:else}{model.title}{/if}
        </h2>
        {#if model.titleControls}<div class="control-row" role="group" aria-label={model.titleControls.id}>
                {#each model.titleControls.controls as control (control.id)}<Control {control} />{/each}
            </div>{/if}
    </Section>
    {#each model.sections as section (section.kind === "controls" ? section.group.id : section.id)}
        {#if section.kind === "controls"}<ControlGroup group={section.group} />{:else}<CategoryButtons model={section.model} />{/if}
    {/each}
    <ControlGroup group={model.search} />
    <ControlGroup group={model.statuses} />
</div>
