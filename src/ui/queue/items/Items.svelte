<script lang="ts">
    import type { QueueViewModel } from "#src/app/presentation/queue/controller.svelte.ts";
    import VirtualGrid from "#src/ui/shared/VirtualGrid.svelte";

    import ItemCard from "./ItemCard.svelte";
    interface Props {
        model: QueueViewModel;
        scrollElement: HTMLElement | null;
    }
    let { model, scrollElement }: Props = $props();
</script>

<VirtualGrid records={model.records} {scrollElement} key={model.recordKey}>
    {#snippet children(record)}<ItemCard model={model.card(record)} />{/snippet}
</VirtualGrid>
