<script lang="ts">
    import type { VideoSnapshot } from "../../models/video-refresh";
    import type { Snippet } from "svelte";
    import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "../../models/video";
    import { fetchVideo, type VideoMetadata } from "../../apis/video";
    import type { HistoryRecord } from "../../apis/history";
    import HistoryPartComparison from "./HistoryPartComparison.svelte";

    import { videoSnapshot } from "../../adapters/video-snapshot";

    interface Props {
        record: HistoryRecord;
        saveMetadata: (snapshot: VideoSnapshot) => Promise<import("../../data/item").AppItemRecord>;
        renderItem: Snippet<[BilibiliVideoMetadata, BilibiliVideoStatus]>;
    }
    let { record, renderItem, saveMetadata }: Props = $props();

    let loading = $state(false);
    let metadata = $state<VideoMetadata | null>(null);
    let error = $state("");
    let item = $state<BilibiliVideoMetadata | null>(null);
    let viewingStatus = $state<BilibiliVideoStatus | null>(null);

    async function load(): Promise<void> {
        if (loading) return;
        loading = true;
        metadata = null;
        error = "";
        const fetchedAt = Date.now();
        try {
            const fetched = await fetchVideo(record.identifier);
            const saved = await saveMetadata(videoSnapshot(fetched, fetchedAt));
            item = saved.metadata;
            viewingStatus = saved.status;
            metadata = fetched;
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not load video details. Please retry.";
        } finally {
            loading = false;
        }
    }
</script>

<div class="mt-4 border-t border-line pt-4" aria-busy={loading}>
    <button
        class="rounded-lg border border-line px-3 py-2 text-sm font-semibold hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:opacity-60"
        onclick={load}
        disabled={loading}
    >
        {loading ? "Loading…" : metadata ? "Reload video details" : "Load and save video details"}
    </button>
    <span class="ml-2 text-sm text-muted" role="status">
        {#if loading}Requesting video details…{:else if metadata}Video details saved locally.{/if}
    </span>
    {#if error}<p class="mt-3 text-sm text-red-800" role="alert">{error}</p>{/if}
    {#if metadata}
        {#if item && viewingStatus}{@render renderItem(item, viewingStatus)}{/if}
        <HistoryPartComparison {record} {metadata} />
        {#if metadata.parts.length > 1}
            <p class="mt-3 text-sm text-muted">History reports one part. Whole-video completion is unknown for this multipart video.</p>
        {/if}
    {/if}
</div>
