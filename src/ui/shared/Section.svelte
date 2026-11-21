<script lang="ts">
    import type { Snippet } from "svelte";

    interface Props {
        label?: string;
        class?: string;
        children: Snippet;
    }
    let { label, class: className = "", children }: Props = $props();
</script>

<section class={`flex w-full min-w-0 flex-wrap items-center gap-x-4 gap-y-1 py-1 text-sm leading-normal ${className}`} aria-label={label}>
    {@render children()}
</section>
