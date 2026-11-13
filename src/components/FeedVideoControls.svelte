<script lang="ts">
    import type { BilibiliUp, BilibiliUpStatus } from "../../integrations/bilibili/models/feed";
    import { loadFeedVideos } from "../app/feed-video-operations";
    import { libraryStorage } from "../app/storage";

    interface Props {
        feed: BilibiliUp;
        status: BilibiliUpStatus;
        changed: () => Promise<void>;
    }

    let { feed, status, changed }: Props = $props();
    let busy = $state(false);
    let message = $state("");
    let error = $state("");

    async function load(latest: boolean): Promise<void> {
        if (busy) return;
        busy = true;
        message = "Loading videos…";
        error = "";
        try {
            const count = await loadFeedVideos(await libraryStorage(), feed.id, latest);
            await changed();
            message = `Loaded ${count} videos.`;
        } catch (cause) {
            message = "";
            error = cause instanceof Error ? cause.message : "Could not load feed videos.";
        } finally { busy = false; }
    }
</script>

<div class="flex flex-wrap items-center gap-2">
    <button class="rounded border px-3 py-2" disabled={busy} onclick={() => load(true)}>Load latest videos</button>
    <button class="rounded border px-3 py-2" disabled={busy || !status.videoCursor?.nextPage} onclick={() => load(false)}>Load older videos</button>
    {#if message}<span role="status">{message}</span>{/if}
    {#if status.videoCursor?.nextPage === null}<span>Reached the end of this upload list.</span>{/if}
    {#if error}<span role="alert">{error}</span>{/if}
</div>
