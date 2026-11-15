<script lang="ts">
    import type { HistoryRecord } from "../../apis/history";
    import type { VideoMetadata } from "../../apis/video";
    import { compareHistoryPart } from "../../adapters/history-part";

    interface Props {
        record: HistoryRecord;
        metadata: VideoMetadata;
    }
    let { record, metadata }: Props = $props();
    const comparison = $derived(compareHistoryPart(record, metadata));
</script>

<div class="mt-3 text-sm text-muted">
    {#if comparison.status === "matched"}
        <p class="text-accent">History CID matches part {comparison.part?.page}.</p>
    {:else if comparison.status === "number-only"}
        <p>Part {comparison.part?.page} matches by number only; history did not provide a usable CID.</p>
    {:else if comparison.status === "conflict"}
        <p>History identity conflicts with the current video or part number. Progress cannot be assigned confidently.</p>
    {:else}
        <p>The history part could not be found in the current metadata.</p>
    {/if}
    {#if comparison.status === "matched" || comparison.status === "number-only"}
        {#if comparison.durationMatches === true}
            <p>History duration matches this part’s duration.</p>
        {:else if comparison.durationMatches === false}
            <p>History duration differs from this part’s duration. The history percentage may not describe this part.</p>
        {:else}
            <p>A duration is missing; the history percentage cannot be verified against this part.</p>
        {/if}
    {/if}
</div>
