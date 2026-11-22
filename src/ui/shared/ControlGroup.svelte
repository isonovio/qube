<script lang="ts">
    import type { ControlGroup } from "#src/app/contracts/controls.ts";

    import Control from "./Control.svelte";
    import Section from "./Section.svelte";
    interface Props {
        group: ControlGroup;
    }
    let { group }: Props = $props();
</script>

<Section label={group.title ? `${group.title} controls` : group.id}>
    {#if group.title}<h2 class="text-base font-semibold">{group.title}</h2>{/if}
    {#each group.controls as control (control.id)}<Control {control} />{/each}
</Section>
{#if group.error}<p role="alert">{group.error}</p>{/if}
