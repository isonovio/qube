<script lang="ts">
    import type { FeedCategory } from "../models/category";
    import { addCategory, renameCategory, removeCategory } from "../app/category-operations";
    import { libraryStorage } from "../app/storage";

    interface Props {
        categories: FeedCategory[];
        selected: string | null | undefined;
        select: (id: string | null) => void;
        changed: () => Promise<void>;
        counts?: Map<string | null, number>;
        busy?: boolean;
        hideEmpty?: boolean;
    }
    let { categories, selected, select, changed, counts, busy = false, hideEmpty = false }: Props = $props();
    const visibleCategories = $derived(categories.filter((category) => !hideEmpty || (counts?.get(category.id) ?? 0) > 0));
    let newName = $state("");
    let editing = $state<{ id: string; name: string } | null>(null);
    let saving = $state(false);
    let error = $state("");

    async function save(event: SubmitEvent, rename: boolean = false): Promise<void> {
        event.preventDefault();
        if (saving || busy || (rename && !editing)) return;
        saving = true;
        error = "";
        try {
            const storage = await libraryStorage();
            if (rename && editing) {
                await renameCategory(storage, editing.id, editing.name);
                editing = null;
            } else {
                await addCategory(storage, newName);
                newName = "";
            }
            await changed();
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not save category."; }
        finally { saving = false; }
    }

    async function remove(id: string): Promise<void> {
        if (saving || busy) return;
        const category = categories.find((category) => category.id === id);
        if (!category || !window.confirm(`Remove category "${category.name}"? Its feeds will become Unassigned. No feeds or videos will be deleted.`)) return;
        saving = true;
        error = "";
        try {
            await removeCategory(await libraryStorage(), id);
            if (editing?.id === id) editing = null;
            await changed();
        } catch (cause) { error = cause instanceof Error ? cause.message : "Could not remove category."; }
        finally { saving = false; }
    }
</script>

<div class="flex flex-col gap-2">
    <div class={counts ? "flex flex-col gap-1" : "flex flex-wrap gap-2"} role="group" aria-label="Categories">
        {#each visibleCategories as category (category.id)}
            <div class="category relative min-w-0">
                <button class="flex w-full items-center justify-between gap-2 text-left aria-pressed:font-bold aria-pressed:underline" aria-pressed={selected === category.id} disabled={saving || busy} onclick={() => select(category.id)}>
                    <span class="min-w-0 break-words">{category.name}</span>{#if counts}<span class="shrink-0 tabular-nums">{counts.get(category.id) ?? 0}</span>{/if}
                </button>
                <div class="actions absolute top-full left-0 z-10 flex w-max border bg-white">
                    <button class="px-2 py-1" aria-label={`Rename ${category.name}`} title="Rename" disabled={saving || busy} onclick={() => { editing = { id: category.id, name: category.name }; error = ""; }}>Rename</button>
                    <button class="px-2 py-1" aria-label={`Remove ${category.name}`} title="Remove category and unassign its feeds" disabled={saving || busy} onclick={() => remove(category.id)}>Remove</button>
                </div>
            </div>
        {/each}
        <div class={counts ? "flex flex-col gap-2" : "flex min-w-0 flex-1 basis-72 items-center gap-2"}>
            {#if !hideEmpty || (counts?.get(null) ?? 0) > 0}
            <button class="flex shrink-0 items-center justify-between gap-2 text-left aria-pressed:font-bold aria-pressed:underline" aria-pressed={selected === null} disabled={saving || busy} onclick={() => select(null)}>
                <span>Unassigned</span>{#if counts}<span class="shrink-0 tabular-nums">{counts.get(null) ?? 0}</span>{/if}
            </button>
            {/if}
            <form class="flex min-w-0 flex-1 items-center gap-2" onsubmit={(event) => save(event)}>
                <input class="min-w-0 flex-1 border px-3 py-1" aria-label="New category" placeholder="New category" bind:value={newName} required disabled={saving || busy} />
                <button disabled={saving || busy || !newName.trim()}>Save</button>
            </form>
        </div>
    </div>
    {#if editing}
        <form class="flex flex-wrap items-end gap-2" onsubmit={(event) => save(event, true)}>
            <label class="flex min-w-0 flex-1 flex-col gap-1">Rename category
                <input class="min-w-0 border px-3 py-1" bind:value={editing.name} required disabled={saving} />
            </label>
            <button disabled={saving}>Save</button>
            <button type="button" class="border px-3 py-1" disabled={saving} onclick={() => editing = null}>Cancel</button>
        </form>
    {/if}
    {#if error}<p role="alert">{error}</p>{/if}
</div>

<style>
    @media (hover: hover) {
        .category:not(:hover):not(:focus-within) .actions { opacity: 0; pointer-events: none; }
    }
    @media (hover: none) {
        .actions { position: static; }
    }
</style>
