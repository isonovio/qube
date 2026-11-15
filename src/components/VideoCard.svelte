<script lang="ts">
    import ItemStateButtons from "./ItemStateButtons.svelte";
    import ThumbnailProgress from "../../integrations/bilibili/components/ThumbnailProgress.svelte";
    import { needsMetadata } from "../app/metadata-queue";
    import { onMount } from "svelte";
    import type { AppItemRecord } from "../app/item-operations";
    import type { ItemState } from "../models/item";
    import { formatDateTime } from "../app/date";
    import { videoTime } from "../app/queue";

    interface Props {
        record: AppItemRecord;
        followedFeedIds: Set<string>;
        busy: boolean;
        update: (id: string, state: ItemState) => Promise<void>;
        ensureMetadata: (record: AppItemRecord, retry?: boolean) => Promise<void>;
        selectFeed: (feedId: string) => void;
        selecting?: boolean;
        selected?: boolean;
        toggle?: () => void;
        now?: number;
    }
    let { record, followedFeedIds, busy, update, ensureMetadata, selectFeed, selecting = false, selected = false, toggle = () => {}, now = Date.now() }: Props = $props();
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
        let visible = false;
        const refresh = () => { if (visible && !loadingDetails && !detailError && needsMetadata(record)) void loadDetails(); };
        const observer = new IntersectionObserver((entries) => {
            visible = entries.some((entry) => entry.isIntersecting);
            refresh();
        }, { rootMargin: "200px" });
        observer.observe(card);
        const timer = setInterval(refresh, 60000);
        return () => { observer.disconnect(); clearInterval(timer); };
    });
    const time = $derived(videoTime(record));
    const age = $derived(time === null ? null : now - time);
    const metadataTint = $derived(age === null || age < 0 ? "" : age < 6 * 3600000 ? "bg-red-100"
        : age < 24 * 3600000 ? "bg-orange-100" : age < 7 * 24 * 3600000 ? "bg-yellow-100" : "");
</script>

<article bind:this={card} class="flex flex-col overflow-hidden rounded border" class:ring-2={selecting && selected} class:ring-inset={selecting && selected}>
    <div class={`relative aspect-video border-2 ${record.status.state === "watched" ? "border-blue-600" : record.status.state === "watch_later" ? "border-green-600" : "border-gray-300"}`}>
        <a class="flex h-full items-center justify-center" href={record.item.metadata.url} target="_blank" rel="noreferrer" aria-label={`${selecting ? "Select" : "Open"} ${record.item.metadata.title}`} onclick={(event) => { if (selecting) { event.preventDefault(); if (!busy) toggle(); } }}>
            {#if record.item.metadata.thumbnailUrl && failedImage !== record.item.metadata.thumbnailUrl}
                <img class="h-full w-full object-cover" src={record.item.metadata.thumbnailUrl} alt="" loading="lazy" onerror={() => failedImage = record.item.metadata.thumbnailUrl} />
            {:else}<span>No thumbnail</span>{/if}
        </a>
        <ThumbnailProgress item={record.item} status={record.status} />
        <ItemStateButtons state={record.status.state} {busy} update={(state) => update(record.item.id, state)} />
        {#if selecting}
            <label class="absolute top-2 right-2 flex items-center bg-white/90 p-2">
                <input type="checkbox" class="size-5" aria-label={`Select ${record.item.metadata.title}`} checked={selected} disabled={busy} onchange={toggle} />
            </label>
        {/if}
    </div>
    <div class={`flex flex-col gap-2 p-3 ${metadataTint}`}>
        <a class="font-bold break-words" href={record.item.metadata.url} target="_blank" rel="noreferrer">{record.item.metadata.title}</a>
        <div class="flex flex-wrap gap-2 text-sm">
            {#each record.item.creators as feed (feed.id)}
                {#if followedFeedIds.has(feed.id)}<button class="underline" onclick={() => selectFeed(feed.id)}>{feed.metadata.name}</button>
                {:else}<span>{feed.metadata.name}</span>{/if}
            {/each}
        </div>
        <p class="text-sm">{time === null ? "Publication date unknown" : `${record.item.metadata.publishedAt === null && record.item.activityAt !== undefined ? "Posted " : ""}${formatDateTime(time)}`}</p>
        {#if loadingDetails}<p class="text-sm" role="status">Loading details…</p>{/if}
        {#if detailError}
            <p class="text-sm" role="alert">{detailError}</p>
            <button class="self-start text-sm" disabled={loadingDetails} onclick={() => loadDetails(true)}>Retry details</button>
        {/if}
    </div>
</article>
