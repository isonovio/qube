<script lang="ts">
    import type { Snippet } from "svelte";
    interface Props {
        title: string;
        count?: number;
        children: Snippet;
    }
    let { title, count, children }: Props = $props();
</script>

<details open>
    <summary class="cursor-pointer font-bold underline decoration-dotted decoration-gray-400 underline-offset-4"
        >{title}{#if count !== undefined}<span class="float-right tabular-nums" title="Filters">{count}</span>{/if}</summary
    >
    <div class="flex flex-col gap-2 pt-2">{@render children()}</div>
</details>
