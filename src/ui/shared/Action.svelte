<script lang="ts">
    import type { ActionControl } from "#src/app/contracts/controls.ts";

    import SecondaryActions from "./SecondaryActions.svelte";
    interface Props {
        control: ActionControl;
        count?: number;
        accessibleLabel?: string;
        fill?: boolean;
    }
    let { control, count, accessibleLabel, fill = false }: Props = $props();
</script>

<div class="group/action relative flex min-w-0 items-center gap-2" class:w-full={fill}>
    <button
        class="flex min-w-0 items-center justify-between gap-2 text-left underline decoration-dotted decoration-gray-400 underline-offset-4"
        class:flex-1={fill}
        aria-label={accessibleLabel ?? control.title ?? control.label}
        aria-pressed={control.selected}
        title={control.title}
        disabled={!control.available}
        onclick={control.run}
    >
        <span class="min-w-0 wrap-break-word">{control.label}</span>
        {#if count !== undefined}<span class="shrink-0 tabular-nums">{count}</span>{/if}
    </button>
    {#if control.actions?.length}
        <SecondaryActions label={control.label} actions={control.actions} />
    {/if}
</div>
