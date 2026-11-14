<script lang="ts">
    import { onMount } from "svelte";
    import type { AppItemRecord } from "../app/item-operations";
    import type { ItemState } from "../models/item";
    import VirtualGrid from "./VirtualGrid.svelte";
    import VideoCard from "./VideoCard.svelte";

    interface Props {
        records: AppItemRecord[];
        scrollElement: HTMLElement | null;
        followedFeedIds: Set<string>;
        pending: string[];
        update: (id: string, state: ItemState) => Promise<void>;
        updateMany: (ids: string[], state: ItemState) => Promise<void>;
        ensureMetadata: (record: AppItemRecord, retry?: boolean) => Promise<void>;
        selectFeed: (id: string) => void;
    }
    let { scrollElement, records, followedFeedIds, pending, update, updateMany, ensureMetadata, selectFeed }: Props = $props();
    let selecting = $state(false);
    let selectedIds = $state<string[]>([]);
    let saving = $state(false);
    let error = $state("");
    let now = $state(Date.now());
    onMount(() => {
        const timer = setInterval(() => { now = Date.now(); }, 60000);
        return () => clearInterval(timer);
    });
    const visibleIds = $derived(new Set(records.map((record) => record.item.id)));
    const selected = $derived(new Set(selectedIds.filter((id) => visibleIds.has(id))));

    $effect(() => {
        if (selectedIds.length !== selected.size) selectedIds = [...selected];
    });

    function toggle(id: string): void {
        if (saving) return;
        selectedIds = selected.has(id) ? selectedIds.filter((value) => value !== id) : [...selectedIds, id];
    }

    async function apply(state: ItemState): Promise<void> {
        if (saving || pending.length || !selected.size) return;
        saving = true;
        error = "";
        try {
            await updateMany([...selected], state);
            selectedIds = [];
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not update selected videos."; }
        finally { saving = false; }
    }
</script>

<div class="flex flex-wrap items-center gap-2" role="group" aria-label="Queue selection">
    <button class="rounded border px-3 py-2" aria-pressed={selecting} disabled={saving} onclick={() => { selecting = !selecting; selectedIds = []; error = ""; }}>{selecting ? "Done" : "Multiselect"}</button>
    {#if selecting}
        <button class="rounded border px-3 py-2" disabled={saving || !records.length} onclick={() => selectedIds = [...visibleIds]}>Select all</button>
        <button class="rounded border px-3 py-2" disabled={saving || !selected.size} onclick={() => selectedIds = []}>Clear selection</button>
        <span role="status">{selected.size} selected</span>
        {#each [{ state: "watched", label: "Mark Watched" }, { state: "watch_later", label: "Watch Later" }, { state: "ignored", label: "Ignored" }] as action}
            <button class="rounded border px-3 py-2" disabled={saving || pending.length > 0 || !selected.size} onclick={() => apply(action.state as ItemState)}>{action.label}</button>
        {/each}
        {#if saving}<span role="status">Saving…</span>{/if}
    {/if}
</div>
{#if error}<p role="alert">{error}</p>{/if}
<VirtualGrid {records} {scrollElement} key={(record) => record.item.id}>
    {#snippet children(record)}
        <VideoCard {record} {followedFeedIds} {now} busy={saving || pending.includes(record.item.id)} {update} {ensureMetadata} {selectFeed}
            {selecting} selected={selected.has(record.item.id)} toggle={() => toggle(record.item.id)} />
    {/snippet}
</VirtualGrid>
