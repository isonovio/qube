<script lang="ts">
    import type { QueueModel } from "../../../app/contracts/queue";
    import VirtualGrid from "../../shared/VirtualGrid.svelte";
    import ItemCard from "./ItemCard.svelte";
    interface Props {
        model: QueueModel;
        scrollElement: HTMLElement | null;
    }
    let { model, scrollElement }: Props = $props();
</script>

<VirtualGrid records={model.records} {scrollElement} key={(record) => record.item.id}>
    {#snippet children(record)}<ItemCard model={model.card(record)} />{/snippet}
</VirtualGrid>
