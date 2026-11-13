<script lang="ts">
    import ThumbnailProgress from "../../integrations/bilibili/components/ThumbnailProgress.svelte";
    import { onMount } from "svelte";
    import type { AppItemRecord } from "../app/item-operations";
    import type { ItemStatus } from "../models/item";
    import { formatDateTime } from "../app/date";
    import { videoTime } from "../app/queue";

    interface Props {
        record: AppItemRecord;
        followedFeedIds: Set<string>;
        busy: boolean;
        update: (id: string, flags: Partial<Pick<ItemStatus, "watched" | "ignored">>) => Promise<void>;
        ensureMetadata: (record: AppItemRecord, retry?: boolean) => Promise<void>;
        selectFeed: (feedId: string) => void;
    }
    let { record, followedFeedIds, busy, update, ensureMetadata, selectFeed }: Props = $props();
    let failedImage = $state<string | null>(null);
    let card: HTMLElement;
    let loadingDetails = $state(false);
    let detailError = $state("");

    async function loadDetails(retry: boolean = false): Promise<void> {
        if (loadingDetails) return;
        loadingDetails = true;
        detailError = "";
        try { await ensureMetadata(record, retry); }
        catch (cause) { detailError = cause instanceof Error ? cause.message : "Could not load video details."; }
        finally { loadingDetails = false; }
    }

    onMount(() => {
        if (record.item.metadata.thumbnailUrl && record.item.metadata.publishedAt !== null && record.item.partsComplete) return;
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                observer.disconnect();
                void loadDetails();
            }
        }, { rootMargin: "200px" });
        observer.observe(card);
        return () => observer.disconnect();
    });
    const time = $derived(videoTime(record));
</script>

<article bind:this={card} class="flex flex-col overflow-hidden rounded border">
    <div class="relative aspect-video border-b">
        <a class="flex h-full items-center justify-center" href={record.item.metadata.url} target="_blank" rel="noreferrer" aria-label={`Open ${record.item.metadata.title}`}>
            {#if record.item.metadata.thumbnailUrl && failedImage !== record.item.metadata.thumbnailUrl}
                <img class="h-full w-full object-cover" src={record.item.metadata.thumbnailUrl} alt="" loading="lazy" onerror={() => failedImage = record.item.metadata.thumbnailUrl} />
            {:else}<span>No thumbnail</span>{/if}
        </a>
        <ThumbnailProgress item={record.item} status={record.status} />
        <div class="absolute top-2 left-2 flex gap-1">
            <button class="rounded bg-white/70 px-3 py-2 font-semibold text-black aria-pressed:font-bold aria-pressed:underline" aria-label={record.status.watched ? "Mark unwatched" : "Mark watched"} aria-pressed={record.status.watched} disabled={busy} onclick={() => update(record.item.id, { watched: !record.status.watched })}>{record.status.watched ? "Watched" : "Watch"}</button>
            <button class="rounded bg-white/70 px-3 py-2 font-semibold text-black aria-pressed:font-bold aria-pressed:underline" aria-label={record.status.ignored ? "Stop ignoring" : "Ignore video"} aria-pressed={record.status.ignored} disabled={busy} onclick={() => update(record.item.id, { ignored: !record.status.ignored })}>{record.status.ignored ? "Ignored" : "Ignore"}</button>
        </div>
    </div>
    <div class="flex flex-col gap-2 p-3">
        <a class="font-bold break-words" href={record.item.metadata.url} target="_blank" rel="noreferrer">{record.item.metadata.title}</a>
        <div class="flex flex-wrap gap-2 text-sm">
            {#each record.item.creators as feed (feed.id)}
                {#if followedFeedIds.has(feed.id)}<button class="underline" onclick={() => selectFeed(feed.id)}>{feed.metadata.name}</button>
                {:else}<span>{feed.metadata.name}</span>{/if}
            {/each}
        </div>
        <p class="text-sm">{time === null ? "Publication date unknown" : formatDateTime(time)}</p>
        {#if loadingDetails}<p class="text-sm" role="status">Loading details…</p>{/if}
        {#if detailError}
            <p class="text-sm" role="alert">{detailError}</p>
            <button class="self-start rounded border px-2 py-1 text-sm" disabled={loadingDetails} onclick={() => loadDetails(true)}>Retry details</button>
        {/if}
    </div>
</article>
