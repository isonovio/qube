<script lang="ts">
    import type { QueueViewModel } from "#src/app/presentation/queue/controller.svelte.ts";

    import Header from "./header/Header.svelte";
    import Items from "./items/Items.svelte";
    interface Props {
        model: QueueViewModel;
    }
    let { model }: Props = $props();
    let scrollElement = $state<HTMLElement | null>(null);
</script>

<main class="flex min-h-0 min-w-0 flex-col">
    <div class="flex w-full min-w-0 flex-col gap-2 shrink-0 p-4">
        <Header model={model.header} />
    </div>
    <div bind:this={scrollElement} class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        <div class="flex w-full min-w-0 flex-col gap-2">
            {#if model.error}<p role="alert">{model.error}</p>{/if}
            {#key model.key}<Items {model} {scrollElement} />{/key}
            {#if model.emptyText}<p>{model.emptyText}</p>{/if}
        </div>
    </div>
</main>
