<script lang="ts">
    import type { ActionControl } from "../../../app/contracts/controls.ts";
    import { itemColors } from "./colors.ts";
    interface Props {
        actions: readonly ActionControl[];
    }
    let { actions }: Props = $props();
    const selectedColors = { check: itemColors.watched, clock: itemColors.later, ignore: itemColors.ignored };
</script>

<div class="absolute top-2 left-2 flex gap-1">
    {#each actions as action (action.id)}
        <button
            class={action.selected ? "text-white" : "bg-white/70 text-black"}
            style:background-color={action.selected ? selectedColors[action.icon ?? "ignore"] : undefined}
            aria-label={action.label}
            title={action.title}
            aria-pressed={action.selected}
            disabled={!action.available}
            onclick={action.run}
        >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                {#if action.icon === "check"}<path d="m5 12 4 4L19 6" />
                {:else if action.icon === "clock"}<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
                {:else}<circle cx="12" cy="12" r="9" /><path d="m6 6 12 12" />{/if}
            </svg>
        </button>
    {/each}
</div>
