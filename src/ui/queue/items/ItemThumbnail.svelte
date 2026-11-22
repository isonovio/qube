<script lang="ts">
    import type { ItemCardViewModel } from "#src/app/presentation/queue/items/card.ts";

    import { itemColors } from "./colors.ts";
    import ItemPlayback from "./ItemPlayback.svelte";
    import ItemStateButtons from "./ItemStateButtons.svelte";
    interface Props {
        model: ItemCardViewModel;
    }
    let { model }: Props = $props();
    let failedImage = $state<string | null>(null);
</script>

<div class="relative aspect-video border-2 border-(--item-color)" style:--item-color={itemColors[model.tone]}>
    {#snippet image()}
        {#if model.thumbnailUrl && failedImage !== model.thumbnailUrl}
            <img class="h-full w-full object-cover" src={model.thumbnailUrl} alt="" loading="lazy" onerror={() => (failedImage = model.thumbnailUrl)} />
        {:else}<span>No thumbnail</span>{/if}
    {/snippet}
    {#if model.selecting}
        <button
            class="flex h-full w-full items-center justify-center"
            aria-label={`Select ${model.title}`}
            aria-pressed={model.selected}
            disabled={!model.available}
            onclick={model.toggleSelection}
        >
            {@render image()}
        </button>
    {:else}
        <a class="flex h-full items-center justify-center" href={model.url} target="_blank" rel="noreferrer" aria-label={`Open ${model.title}`}>
            {@render image()}
        </a>
    {/if}
    {#if model.playback}<ItemPlayback model={model.playback} />{/if}
    <ItemStateButtons actions={model.actions} />
    {#if model.selecting}<label class="absolute top-2 right-2 flex items-center bg-white/90 p-2"
            ><input
                type="checkbox"
                class="size-5"
                aria-label={`Select ${model.title}`}
                checked={model.selected}
                disabled={!model.available}
                onchange={model.toggleSelection}
            /></label
        >{/if}
</div>
