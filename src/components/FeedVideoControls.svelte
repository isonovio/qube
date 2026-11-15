<script lang="ts">
    import { onDestroy, untrack } from "svelte";
    import Section from "./Section.svelte";
    import type { BilibiliUp, BilibiliUpStatus } from "../../integrations/bilibili/models/feed";
    import { createFeedVideoControl } from "../controls/feed-videos.svelte";

    interface Props { feed: BilibiliUp; status: BilibiliUpStatus; changed: () => Promise<void>; busy?: boolean }
    let { feed, status, changed, busy = $bindable(false) }: Props = $props();
    const control = untrack(() => createFeedVideoControl(feed, () => changed(), () => busy, (value) => { busy = value; }));
    let started = $state(false);
    $effect(() => {
        if (!busy && !started) {
            started = true;
            untrack(() => { void control.load("refresh"); });
        }
    });
    onDestroy(control.dispose);
</script>

<Section label="Feed loading controls">
    <button disabled={busy} onclick={() => control.load("latest")}>Load latest videos</button>
    <button disabled={busy || !status.videoCursor?.nextPage} onclick={() => control.load("older")}>Load older videos</button>
    <button disabled={busy} onclick={() => control.load("all")}>Load all videos</button>
    {#if status.videoCursor?.nextPage === null}<span>Reached the end of this upload list.</span>{/if}
    {#if control.error}<span role="alert">{control.error}</span>{/if}
</Section>
