<script lang="ts">
    import type { CategoryModel } from "../../app/contracts/categories";
    import Control from "./Control.svelte";
    interface Props {
        model: CategoryModel;
        vertical?: boolean;
    }
    let { model, vertical = false }: Props = $props();
</script>

<div class="section-stack">
    <div class={vertical ? "flex flex-col gap-1" : "ui-section"} role="group" aria-label="Categories">
        {#each model.entries as entry (entry.id)}
            <div class="category relative min-w-0">
                <button
                    class="flex w-full items-center justify-between gap-2 text-left"
                    aria-pressed={entry.select.selected}
                    disabled={!entry.select.available}
                    onclick={entry.select.run}
                >
                    <span class="min-w-0 wrap-break-word">{entry.name}</span>{#if entry.count !== undefined}<span class="shrink-0 tabular-nums" title="Unwatched videos"
                            >{entry.count}</span
                        >{/if}
                </button>
                <div class="actions absolute top-full left-0 z-10 flex w-max gap-3 border bg-white p-2">
                    {#if entry.rename}<button aria-label={entry.rename.label} disabled={!entry.rename.available} onclick={entry.rename.run}>Rename</button>{/if}
                    {#if entry.remove}<button aria-label={entry.remove.label} disabled={!entry.remove.available} onclick={entry.remove.run}>Remove</button>{/if}
                </div>
            </div>
        {/each}
        <div class={vertical ? "flex flex-col gap-2" : "flex min-w-0 flex-1 basis-72 items-center gap-2"}>
            {#if model.unassigned}
                <button
                    class="flex shrink-0 items-center justify-between gap-2 text-left"
                    aria-pressed={model.unassigned.select.selected}
                    disabled={!model.unassigned.select.available}
                    onclick={model.unassigned.select.run}
                >
                    <span>{model.unassigned.name}</span>{#if model.unassigned.count !== undefined}<span class="tabular-nums" title="Unwatched videos">{model.unassigned.count}</span
                        >{/if}
                </button>
            {/if}
            <div class="flex min-w-0 flex-1 items-center gap-2"><Control control={model.create} /><Control control={model.save} /></div>
        </div>
    </div>
    {#if model.editing}
        <div class="ui-section"><Control control={model.editing.input} /><Control control={model.editing.save} /><Control control={model.editing.cancel} /></div>
    {/if}
    {#if model.error}<p role="alert">{model.error}</p>{/if}
</div>

<style>
    @media (hover: hover) {
        .category:not(:hover):not(:focus-within) .actions {
            opacity: 0;
            pointer-events: none;
        }
    }
    @media (hover: none) {
        .actions {
            position: static;
        }
    }
</style>
