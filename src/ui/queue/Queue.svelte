<script lang="ts">
    import type { QueueModel } from "../../app/contracts/queue";
    import Header from "./header/Header.svelte";
    import Items from "./items/Items.svelte";
    import ControlGroup from "../shared/ControlGroup.svelte";
    interface Props { model: QueueModel }
    let { model }: Props = $props();
    let scrollElement = $state<HTMLElement | null>(null);
</script>

<main bind:this={scrollElement} class="min-w-0 overflow-y-auto overscroll-contain p-4">
    <div class="section-stack">
        <Header {model} />
        <ControlGroup group={model.selection} />
        {#if model.error}<p role="alert">{model.error}</p>{/if}
        {#key model.key}<Items {model} {scrollElement} />{/key}
        {#if model.emptyText}<p>{model.emptyText}</p>{/if}
    </div>
</main>
