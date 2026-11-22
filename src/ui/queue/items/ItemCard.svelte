<script lang="ts">
    import { onMount } from "svelte";

    import type { ItemCardViewModel } from "#src/app/presentation/queue/items/card.ts";
    import Control from "#src/ui/shared/Control.svelte";

    import ItemThumbnail from "./ItemThumbnail.svelte";
    interface Props {
        model: ItemCardViewModel;
    }
    let { model }: Props = $props();
    let card: HTMLElement;
    const tints = { none: "", recent: "bg-red-100", today: "bg-orange-100", week: "bg-yellow-100" };
    onMount(() => {
        const observer = new IntersectionObserver((entries) => model.visible(entries.some((entry) => entry.isIntersecting)), { rootMargin: "200px" });
        observer.observe(card);
        return () => {
            observer.disconnect();
            model.visible(false);
        };
    });
</script>

<article
    bind:this={card}
    class="flex flex-col overflow-hidden rounded border"
    class:ring-2={model.selecting && model.selected}
    class:ring-inset={model.selecting && model.selected}
>
    <ItemThumbnail {model} />
    <div class={`flex flex-col gap-2 p-3 ${tints[model.tint]}`}>
        <a class="font-bold wrap-break-word" href={model.url} target="_blank" rel="noreferrer">{model.title}</a>
        <div class="flex flex-wrap gap-2 text-sm">
            {#each model.feeds as feed (feed.id)}
                {#if feed.select}<button class="underline decoration-dotted decoration-gray-400 underline-offset-4" onclick={feed.select}>{feed.name}</button>{:else}<span
                        >{feed.name}</span
                    >{/if}
            {/each}
        </div>
        <p class="text-sm">{model.date}</p>
        {#if model.loadingDetails}<p class="text-sm" role="status">Loading details…</p>{/if}
        {#if model.detailError}<p class="text-sm" role="alert">{model.detailError}</p>
            <Control control={model.retry} />{/if}
    </div>
</article>
