<script lang="ts">
    import type { Snippet } from "svelte";
    interface Props { title: string; children: Snippet }
    let { title, children }: Props = $props();
</script>

<details open>
    <summary class="cursor-pointer font-bold">{title}</summary>
    <div class="flex flex-col gap-2 pt-2">{@render children()}</div>
</details>
