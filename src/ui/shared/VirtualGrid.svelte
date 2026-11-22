<script lang="ts" generics="T">
    import type { Snippet } from "svelte";

    import { createVirtualGridController, gridGap } from "./virtual-grid.svelte.ts";

    interface Props {
        records: readonly T[];
        scrollElement: HTMLElement | null;
        key: (record: T) => string;
        children: Snippet<[T]>;
    }
    let { records, scrollElement, key, children }: Props = $props();
    let container: HTMLDivElement;
    const grid = createVirtualGridController(
        () => ({ records, scrollElement, key }),
        () => container,
    );
    const measure = grid.measure;
</script>

<div bind:this={container} class="relative w-full" style:height={grid.height + "px"}>
    {#each grid.rows as row (row.key)}
        <div
            data-index={row.index}
            use:measure={row.index}
            class="absolute left-0 top-0 grid w-full items-start"
            style:gap={`${gridGap}px`}
            style:grid-template-columns={"repeat(" + grid.columns + ", minmax(0, 1fr))"}
            style:transform={"translateY(" + (row.start - grid.offset) + "px)"}
        >
            {#each records.slice(row.index * grid.columns, (row.index + 1) * grid.columns) as record (key(record))}
                {@render children(record)}
            {/each}
        </div>
    {/each}
</div>
