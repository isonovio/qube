<script lang="ts">
    import type { ActionControl } from "../../app/contracts/controls";
    import Action from "./Action.svelte";

    interface Props {
        label: string;
        actions: readonly ActionControl[];
    }
    let { label, actions }: Props = $props();
    const id = $props.id();
    let trigger: HTMLButtonElement;
    let popup: HTMLDivElement;
    let open = $state(false);
    let top = $state(0);
    let left = $state(0);

    function position(): void {
        const anchor = trigger.getBoundingClientRect();
        const bounds = popup.getBoundingClientRect();
        left = Math.max(8, Math.min(anchor.left, window.innerWidth - bounds.width - 8));
        top = Math.max(8, anchor.bottom + bounds.height <= window.innerHeight - 8 ? anchor.bottom : anchor.top - bounds.height);
    }

    $effect(() => {
        if (!open) return;
        position();
        window.addEventListener("resize", position);
        document.addEventListener("scroll", position, true);
        return () => {
            window.removeEventListener("resize", position);
            document.removeEventListener("scroll", position, true);
        };
    });
</script>

<button
    bind:this={trigger}
    class="shrink-0 underline decoration-dotted decoration-gray-400 underline-offset-4"
    popovertarget={id}
    aria-label={`${label} actions`}
    aria-expanded={open}>…</button
>
<div
    bind:this={popup}
    {id}
    popover="auto"
    class="fixed inset-auto m-0 max-w-[calc(100vw-1rem)] border bg-white p-2 text-sm"
    style:top={`${top}px`}
    style:left={`${left}px`}
    ontoggle={(event) => (open = event.newState === "open")}
>
    <div class="flex flex-wrap gap-3" role="group" aria-label={`${label} actions`}>
        {#each actions as action (action.id)}<Action control={action} />{/each}
    </div>
</div>
