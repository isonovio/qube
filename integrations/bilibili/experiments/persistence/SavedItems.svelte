<script lang="ts">
    import { itemKey } from "../../../../src/data/models/item.ts";

    import ItemView from "../ItemView.svelte";
    import { loadSavedItems, type AppItemRecord } from "../../data/item";
    import { setItemState } from "../../../../src/data/library/updates/item.ts";
    import { libraryStorage } from "../../../../src/app/services/storage/connection.ts";
    import type { ItemState } from "../../../../src/data/models/item";

    interface Props {
        revision: number;
    }
    let { revision }: Props = $props();
    let items = $state<AppItemRecord[]>([]);
    let error = $state("");
    let loading = $state(true);
    let saving = $state(false);
    let requestId = 0;

    async function refresh(): Promise<void> {
        const current = ++requestId;
        loading = true;
        error = "";
        try {
            const saved = await loadSavedItems(await libraryStorage());
            if (current === requestId) items = saved;
        } catch (cause) {
            if (current === requestId) error = cause instanceof Error ? cause.message : "Could not read saved items.";
        } finally {
            if (current === requestId) loading = false;
        }
    }

    async function update(itemId: string, state: ItemState): Promise<void> {
        if (saving) return;
        saving = true;
        error = "";
        try {
            await setItemState(await libraryStorage(), itemId, state);
            await refresh();
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not save this change.";
        } finally {
            saving = false;
        }
    }

    $effect(() => {
        revision;
        void refresh();
    });
</script>

<section class="mt-10 border-t border-line pt-8" aria-labelledby="saved-title">
    <h2 id="saved-title" class="text-xl font-semibold">Saved items experiment</h2>
    <p class="mt-3 text-sm text-muted">
        Video details and local flags stay in this browser profile after you close or reload the dashboard. Playback progress stays with each video; automatic completion is not
        enabled yet.
    </p>
    <button class="mt-4 rounded-lg border border-line px-3 py-2 text-sm hover:text-accent disabled:opacity-60" onclick={refresh} disabled={loading || saving}
        >Refresh saved items</button
    >
    <p class="mt-3 text-sm text-muted" role="status">{loading ? "Reading saved items…" : `${items.length} saved item(s).`}</p>
    {#if error}<p class="mt-3 text-sm text-red-800" role="alert">{error}</p>{/if}
    <ul class="mt-4 grid gap-4">
        {#each items as entry (itemKey(entry.identity))}
            <li class="rounded-xl border border-line bg-white p-5">
                <div class="flex flex-wrap items-center gap-3 text-sm">
                    <span>{entry.status.state}</span>
                    {#each ["unwatched", "watched", "watch_later", "ignored"] as state}
                        <button class="rounded border px-3 py-2" disabled={saving || loading} onclick={() => update(itemKey(entry.identity), state as ItemState)}>{state}</button>
                    {/each}
                </div>
                <ItemView item={entry.metadata} status={entry.status} />
            </li>
        {/each}
    </ul>
</section>
