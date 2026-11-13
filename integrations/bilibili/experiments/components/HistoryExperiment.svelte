<script lang="ts">
    import type { VideoSnapshot } from "../../models/video-refresh";
    import type { Snippet } from "svelte";
    import type { BilibiliVideo, BilibiliVideoStatus } from "../../models/video";
    import { fetchHistoryPage, type HistoryPage } from "../../api/history";
    import HistoryRecordCard from "./HistoryRecordCard.svelte";

    interface Props {
        renderItem: Snippet<[BilibiliVideo, BilibiliVideoStatus]>;
        saveMetadata: (snapshot: VideoSnapshot) => Promise<{ item: BilibiliVideo; status: BilibiliVideoStatus }>;
    }
    let { renderItem, saveMetadata }: Props = $props();

    let loading = $state(false);
    let result = $state<HistoryPage | null>(null);
    let error = $state("");

    async function loadHistory(): Promise<void> {
        if (loading) return;
        loading = true;
        error = "";
        result = null;
        try {
            result = await fetchHistoryPage();
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not load history. Please retry.";
        } finally {
            loading = false;
        }
    }
</script>

<section class="mt-10 border-t border-line pt-8" aria-labelledby="history-title" aria-busy={loading}>
    <h2 id="history-title" class="text-xl font-semibold">Bilibili history experiment</h2>
    <p class="mt-3 text-sm leading-relaxed text-muted">
        Sign in to Bilibili in this browser profile, then load one page of recent history.
        History stays in this tab. Loading video details saves metadata locally for review below. Nothing is changed on Bilibili.
    </p>
    <button
        class="mt-5 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:opacity-60"
        onclick={loadHistory}
        disabled={loading}
    >
        {loading ? "Loading…" : "Load recent history"}
    </button>
    <div class="mt-4 text-sm text-muted" role="status">
        {#if loading}
            Requesting one page from Bilibili…
        {:else if result}
            Received {result.received} entries: {result.records.length} videos,
            {result.unsupported} unsupported entries, {result.invalid} invalid entries.
            {#if result.received === 0}No history was returned.{/if}
        {/if}
    </div>
    {#if error}<p class="mt-4 text-sm text-red-800" role="alert">{error}</p>{/if}
    {#if result && result.records.length > 0}
        <p class="mt-3 text-sm leading-relaxed text-muted">
            Ordered by recent viewing. Load video details to inspect publication dates, creators, and parts.
            Progress uses the position and duration reported in history; load details to compare it with a part. It does not mark the whole video watched.
        </p>
        <ul class="mt-5 grid gap-3">
            {#each result.records as record}
                <li><HistoryRecordCard {record} {renderItem} {saveMetadata} /></li>
            {/each}
        </ul>
    {/if}
</section>
