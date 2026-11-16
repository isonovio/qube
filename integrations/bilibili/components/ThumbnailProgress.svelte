<script lang="ts">
    import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "../models/video";
    import { videoProgress } from "../models/video-progress";
    import { formatDuration } from "../../../src/app/presentation/queue/items/playback";

    interface Props {
        item: BilibiliVideoMetadata;
        status: BilibiliVideoStatus;
    }
    let { item, status }: Props = $props();
    const progress = $derived(videoProgress(item, status));
    const weighted = $derived(progress.segments.every((segment) => segment.total !== null));
</script>

<div
    class="pointer-events-none absolute right-2 bottom-3 bg-white/70 px-2 py-1 text-sm font-semibold text-black"
    title="Recorded playback. Parts without playback evidence count as zero; manually marking watched does not invent playback time."
>
    {#if !progress.completeInventory && progress.segments.length}Known parts ·
    {/if}{formatDuration(progress.watched)} / {formatDuration(progress.total)}
</div>
<div class="pointer-events-none absolute inset-x-0 bottom-0 flex h-2 gap-0.5" aria-label="Recorded playback by part">
    {#each progress.segments as segment (segment.id)}
        <div
            class="h-full min-w-0 bg-white/60"
            style:flex={weighted ? segment.total : 1}
            role="progressbar"
            aria-label={segment.label}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={segment.fraction === null ? undefined : segment.fraction * 100}
            aria-valuetext={segment.fraction === null ? "Progress unknown" : `${formatDuration(segment.watched)} / ${formatDuration(segment.total)} recorded`}
        >
            <div
                class={`h-full ${status.state === "watched" ? "bg-blue-600" : status.state === "watch_later" ? "bg-green-600" : "bg-black/80"}`}
                style:width={`${(segment.fraction ?? 0) * 100}%`}
            ></div>
        </div>
    {/each}
</div>
