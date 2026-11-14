<script lang="ts">
    import type { ItemState } from "../models/item";

    interface Props {
        state: ItemState;
        busy: boolean;
        update: (state: ItemState) => Promise<void>;
    }
    let { state, busy, update }: Props = $props();
    const actions = [
        { state: "watched", label: "Mark Watched" },
        { state: "watch_later", label: "Watch Later" },
        { state: "ignored", label: "Ignored" },
    ] as const;
</script>

<div class="absolute top-2 left-2 flex gap-1">
    {#each actions as action}
        <button class="rounded bg-white/70 px-3 py-2 text-black aria-pressed:bg-white/95 aria-pressed:ring-2 aria-pressed:ring-inset"
            aria-label={action.label} title={state === action.state ? `${action.label} — click to mark unwatched` : action.label}
            aria-pressed={state === action.state} disabled={busy}
            onclick={() => update(state === action.state ? "unwatched" : action.state)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                {#if action.state === "watched"}<path d="m5 12 4 4L19 6" />
                {:else if action.state === "watch_later"}<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
                {:else}<circle cx="12" cy="12" r="9" /><path d="m6 6 12 12" />{/if}
            </svg>
        </button>
    {/each}
</div>
