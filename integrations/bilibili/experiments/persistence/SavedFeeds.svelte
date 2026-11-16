<script lang="ts">
    import { feedKey, type AppFeedRecord } from "../../../../src/data/models/feed.ts";
    import { sortedFeeds } from "../../../../src/data/library/queries/feeds.ts";
    import { setFeedPreferences } from "../../../../src/data/library/updates/feed.ts";
    import { libraryStorage } from "../../../../src/app/services/storage/connection.ts";
    import FeedPreferences from "./FeedPreferences.svelte";

    interface Props {
        revision: number;
    }
    let { revision }: Props = $props();
    let records = $state<AppFeedRecord[]>([]);
    let loading = $state(true);
    let error = $state("");
    let generation = $state(0);
    let request = 0;

    async function refresh(resetDrafts: boolean = false): Promise<void> {
        const current = ++request;
        loading = true;
        error = "";
        try {
            const library = await (await libraryStorage()).snapshot();
            const saved = sortedFeeds(library);
            if (current === request) {
                records = saved;
                if (resetDrafts) generation++;
            }
        } catch (cause) {
            if (current === request) error = cause instanceof Error ? cause.message : "Could not load creators.";
        } finally {
            if (current === request) loading = false;
        }
    }

    async function save(feedId: string, priority: number | null): Promise<void> {
        await setFeedPreferences(await libraryStorage(), { feedId, priority });
    }

    $effect(() => {
        revision;
        void refresh();
    });
</script>

<section class="mt-10 border-t border-line pt-8" aria-labelledby="feeds-title">
    <h2 id="feeds-title" class="text-xl font-semibold">Saved creators experiment</h2>
    <p class="mt-3 text-sm text-muted">
        Set local priorities for creators found in saved videos. This does not follow or unfollow anyone on Bilibili. Refresh discards unsaved edits.
    </p>
    <button class="mt-4 rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-60" onclick={() => refresh(true)} disabled={loading}>Refresh saved creators</button>
    {#if loading}<p class="mt-3 text-sm text-muted" role="status">Loading creators…</p>{/if}
    {#if error}<p class="mt-3 text-sm text-red-800" role="alert">{error}</p>{/if}
    {#key generation}
        <ul class="mt-4 grid gap-3">
            {#each records as record (feedKey(record.identity))}<li><FeedPreferences {record} {save} /></li>{/each}
        </ul>
    {/key}
    {#if !loading && records.length === 0 && !error}<p class="mt-3 text-sm text-muted">Load history or video details to discover creators.</p>{/if}
</section>
