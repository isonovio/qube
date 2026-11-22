<script lang="ts">
    import type { ActionControl } from "../../app/contracts/controls.ts";
    import Action from "./Action.svelte";

    interface Props {
        label: string;
        actions: readonly ActionControl[];
    }
    let { label, actions }: Props = $props();
</script>

<div
    class="pointer-events-none absolute top-full left-0 z-20 flex w-max items-center gap-3 border bg-white p-2 opacity-0 group-hover/action:pointer-events-auto group-hover/action:opacity-100 group-focus-within/action:pointer-events-auto group-focus-within/action:opacity-100"
    role="group"
    aria-label={`${label} actions`}
>
    {#each actions as action (action.id)}<Action control={action} />{/each}
</div>
