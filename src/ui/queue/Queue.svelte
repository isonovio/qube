<script lang="ts">
    import type { QueueModel } from "../../app/contracts/queue";
    import Header from "./header/Header.svelte";
    import Items from "./items/Items.svelte";
    import ControlGroup from "../shared/ControlGroup.svelte";
    interface Props {
        model: QueueModel;
    }
    let { model }: Props = $props();
    let scrollElement = $state<HTMLElement | null>(null);
</script>

<main class="flex min-h-0 min-w-0 flex-col">
    <div class="section-stack shrink-0 p-4">
        <Header {model} />
        <ControlGroup group={model.selection} />
    </div>
    <div bind:this={scrollElement} class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        <div class="section-stack">
            {#if model.error}<p role="alert">{model.error}</p>{/if}
            {#key model.key}<Items {model} {scrollElement} />{/key}
            {#if model.emptyText}<p>{model.emptyText}</p>{/if}
        </div>
    </div>
</main>
