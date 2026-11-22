<script lang="ts">
    import type { PlaybackViewModel } from "#src/app/presentation/queue/items/playback-model.ts";
    interface Props {
        model: PlaybackViewModel;
    }
    let { model }: Props = $props();
</script>

<div
    class="pointer-events-none absolute right-2 bottom-3 bg-white/70 px-2 py-1 text-sm font-semibold text-black"
    title="Recorded playback. Parts without playback evidence count as zero; manually marking watched does not invent playback time."
>
    {model.text}
</div>
<div class="pointer-events-none absolute inset-x-0 bottom-0 flex h-2 gap-0.5" aria-label="Recorded playback by part">
    {#each model.segments as segment (segment.id)}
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
            <div class="h-full bg-(--item-color)" style:width={`${(segment.fraction ?? 0) * 100}%`}></div>
        </div>
    {/each}
</div>
