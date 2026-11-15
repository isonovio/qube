<script lang="ts">
    import type { Snippet } from "svelte";

    interface Props {
        kind?: "operations" | "title";
        label?: string;
        class?: string;
        children: Snippet;
    }
    let { kind = "operations", label, class: className = "", children }: Props = $props();
</script>

<section class={`ui-section ${className}`} class:ui-section-title={kind === "title"} aria-label={label}>
    {@render children()}
</section>
