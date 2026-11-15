<script lang="ts">
    import { onMount } from "svelte";
    import type { ItemCardModel } from "../../../app/contracts/cards";
    import ItemStateButtons from "./ItemStateButtons.svelte";
    import Control from "../../shared/Control.svelte";
    interface Props {
        model: ItemCardModel;
    }
    let { model }: Props = $props();
    let card: HTMLElement;
    let failedImage = $state<string | null>(null);
    const borders = { normal: "border-black", watched: "border-blue-600", later: "border-green-600", ignored: "border-gray-500" };
    const progressColors = { normal: "bg-black", watched: "bg-blue-600", later: "bg-green-600", ignored: "bg-gray-500" };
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
    <div class={`relative aspect-video border-2 ${borders[model.tone]}`}>
        <a
            class="flex h-full items-center justify-center"
            href={model.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`${model.selecting ? "Select" : "Open"} ${model.title}`}
            onclick={(event) => {
                if (model.selecting) {
                    event.preventDefault();
                    model.toggleSelection();
                }
            }}
        >
            {#if model.thumbnailUrl && failedImage !== model.thumbnailUrl}
                <img class="h-full w-full object-cover" src={model.thumbnailUrl} alt="" loading="lazy" onerror={() => (failedImage = model.thumbnailUrl)} />
            {:else}<span>No thumbnail</span>{/if}
        </a>
        {#if model.playback}
            <div
                class="pointer-events-none absolute right-2 bottom-3 bg-white/70 px-2 py-1 text-sm font-semibold text-black"
                title="Recorded playback. Parts without playback evidence count as zero; manually marking watched does not invent playback time."
            >
                {model.playback.text}
            </div>
            <div class="pointer-events-none absolute inset-x-0 bottom-0 flex h-2 gap-0.5" aria-label="Recorded playback by part">
                {#each model.playback.segments as segment (segment.id)}
                    <div
                        class="h-full min-w-0 bg-white/60"
                        style:flex={segment.weight}
                        role="progressbar"
                        aria-label={segment.label}
                        aria-valuemin="0"
                        aria-valuemax="100"
                        aria-valuenow={segment.fraction === null ? undefined : segment.fraction * 100}
                        aria-valuetext={segment.text}
                    >
                        <div class={`h-full ${progressColors[model.tone]}`} style:width={`${(segment.fraction ?? 0) * 100}%`}></div>
                    </div>
                {/each}
            </div>
        {/if}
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
    <div class={`flex flex-col gap-2 p-3 ${tints[model.tint]}`}>
        <a class="font-bold wrap-break-word" href={model.url} target="_blank" rel="noreferrer">{model.title}</a>
        <div class="flex flex-wrap gap-2 text-sm">
            {#each model.feeds as feed (feed.id)}
                {#if feed.select}<button class="underline" onclick={feed.select}>{feed.name}</button>{:else}<span>{feed.name}</span>{/if}
            {/each}
        </div>
        <p class="text-sm">{model.date}</p>
        {#if model.loadingDetails}<p class="text-sm" role="status">Loading details…</p>{/if}
        {#if model.detailError}<p class="text-sm" role="alert">{model.detailError}</p>
            <Control control={model.retry} />{/if}
    </div>
</article>
