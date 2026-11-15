<script lang="ts">
    import type { FeedCategory } from "../models/category";
    import { createCategoryControl } from "../controls/categories.svelte";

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
    const control = createCategoryControl(() => categories, () => changed(), () => busy);
</script>

<div class="section-stack">
    <div class={counts ? "flex flex-col gap-1" : "ui-section"} role="group" aria-label="Categories">
        {#each visibleCategories as category (category.id)}
            <div class="category relative min-w-0">
                <button class="flex w-full items-center justify-between gap-2 text-left " aria-pressed={selected === category.id} disabled={control.saving || busy} onclick={() => select(category.id)}>
                    <span class="min-w-0 break-words">{category.name}</span>{#if counts}<span class="shrink-0 tabular-nums">{counts.get(category.id) ?? 0}</span>{/if}
                </button>
                <div class="actions absolute top-full left-0 z-10 flex w-max gap-3 border bg-white p-2">
                    <button aria-label={`Rename ${category.name}`} title="Rename" disabled={control.saving || busy} onclick={() => control.edit(category)}>Rename</button>
                    <button aria-label={`Remove ${category.name}`} title="Remove category and unassign its feeds" disabled={control.saving || busy} onclick={() => control.remove(category.id)}>Remove</button>
                </div>
            </div>
        {/each}
        <div class={counts ? "flex flex-col gap-2" : "flex min-w-0 flex-1 basis-72 items-center gap-2"}>
            {#if !hideEmpty || (counts?.get(null) ?? 0) > 0}
            <button class="flex shrink-0 items-center justify-between gap-2 text-left " aria-pressed={selected === null} disabled={control.saving || busy} onclick={() => select(null)}>
                <span>Unassigned</span>{#if counts}<span class="shrink-0 tabular-nums">{counts.get(null) ?? 0}</span>{/if}
            </button>
            {/if}
            <form class="flex min-w-0 flex-1 items-center gap-2" onsubmit={(event) => { event.preventDefault(); void control.save(); }}>
                <input class="control-input flex-1" aria-label="New category" placeholder="New category" bind:value={control.newName} required disabled={control.saving || busy} />
                <button disabled={control.saving || busy || !control.newName.trim()}>Save</button>
            </form>
        </div>
    </div>
    {#if control.editing}
        <form class="ui-section" onsubmit={(event) => { event.preventDefault(); void control.save(true); }}>
            <label class="flex min-w-0 flex-1 flex-col gap-1">Rename category
                <input class="control-input" bind:value={control.editing.name} required disabled={control.saving} />
            </label>
            <button disabled={control.saving}>Save</button>
            <button type="button"  disabled={control.saving} onclick={control.cancel}>Cancel</button>
        </form>
    {/if}
    {#if control.error}<p role="alert">{control.error}</p>{/if}
</div>

<style>
    @media (hover: hover) {
        .category:not(:hover):not(:focus-within) .actions { opacity: 0; pointer-events: none; }
    }
    @media (hover: none) {
        .actions { position: static; }
    }
</style>
