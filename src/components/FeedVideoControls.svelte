<script lang="ts">
    import { onDestroy } from "svelte";
    import type { BilibiliUp, BilibiliUpStatus } from "../../integrations/bilibili/models/feed";
    import { loadFeedVideos, loadAllFeedVideos } from "../app/feed-video-operations";
    import { libraryStorage } from "../app/storage";

    interface Props {
        feed: BilibiliUp;
        status: BilibiliUpStatus;
        changed: () => Promise<void>;
        busy?: boolean;
    }

    let { feed, status, changed, busy = $bindable(false) }: Props = $props();
    let loadingAll = $state(false);
    let stopped = $state(false);
    let destroyed = false;
    onDestroy(() => { destroyed = true; });
    let message = $state("");
    let error = $state("");

    async function load(latest: boolean | "all"): Promise<void> {
        if (busy) return;
        busy = true;
        loadingAll = latest === "all";
        stopped = false;
        message = "Loading videos…";
        error = "";
        try {
            const storage = await libraryStorage();
            if (latest === "all") {
                await loadAllFeedVideos(storage, feed.id, async (count) => {
                    message = `Loaded ${count} videos.`;
                    await changed();
                }, () => stopped || destroyed);
                if (stopped) message = "Stopped. Loaded pages are saved; Load older videos continues from the saved position.";
            } else {
                const count = await loadFeedVideos(storage, feed.id, latest);
                await changed();
                message = `Loaded ${count} videos.`;
            }
        } catch (cause) {
            message = "";
            error = cause instanceof Error ? cause.message : "Could not load feed videos.";
        } finally { busy = false; loadingAll = false; }
    }
</script>

<div class="flex flex-wrap items-center gap-2">
    <button class="rounded border px-3 py-2" disabled={busy} onclick={() => load(true)}>Load latest videos</button>
    <button class="rounded border px-3 py-2" disabled={busy || !status.videoCursor?.nextPage} onclick={() => load(false)}>Load older videos</button>
    <button class="rounded border px-3 py-2" disabled={busy} onclick={() => load("all")}>Load all videos</button>
    {#if loadingAll}<button class="rounded border px-3 py-2" disabled={stopped} onclick={() => stopped = true}>{stopped ? "Stopping…" : "Stop"}</button>{/if}
    {#if message}<span role="status">{message}</span>{/if}
    {#if status.videoCursor?.nextPage === null}<span>Reached the end of this upload list.</span>{/if}
    {#if error}<span role="alert">{error}</span>{/if}
</div>
