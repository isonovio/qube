<script lang="ts" generics="T">
    import { onMount, untrack, type Snippet } from "svelte";
    import { Virtualizer, elementScroll, observeElementOffset, observeElementRect, type VirtualItem } from "@tanstack/virtual-core";

    interface Props {
        records: T[];
        scrollElement: HTMLElement | null;
        key: (record: T) => string;
        children: Snippet<[T]>;
    }
    let { records, scrollElement, key, children }: Props = $props();
    let container: HTMLDivElement;
    let columns = $state(1);
    let width = $state(288);
    let offset = $state(0);
    let rows = $state.raw<VirtualItem[]>([]);
    let height = $state(0);
    let mounted = $state(false);

    const virtualizer = new Virtualizer<HTMLElement, HTMLDivElement>({
        count: 0,
        getScrollElement: () => null,
        estimateSize: () => 340,
        scrollToFn: elementScroll,
        observeElementRect,
        observeElementOffset,
        onChange: sync,
        useAnimationFrameWithResizeObserver: true,
    });

    function sync(): void {
        rows = virtualizer.getVirtualItems();
        height = virtualizer.getTotalSize();
    }

    function measure(node: HTMLDivElement, _index: number): { update: () => void; destroy: () => void } {
        virtualizer.measureElement(node);
        return { update: () => virtualizer.measureElement(node), destroy: () => virtualizer.measureElement(null) };
    }

    $effect(() => {
        const count = Math.ceil(records.length / columns);
        const rowKeys = Array.from({ length: count }, (_, index) =>
            records
                .slice(index * columns, (index + 1) * columns)
                .map(key)
                .join(","),
        );
        const estimate = (((width - (columns - 1) * 16) / columns) * 9) / 16 + 160;
        const options = {
            count,
            scrollMargin: offset,
            getScrollElement: () => scrollElement,
            estimateSize: () => estimate,
            getItemKey: (index: number) => rowKeys[index]!,
            gap: 16,
            overscan: 3,
        };
        if (mounted)
            untrack(() => {
                virtualizer.setOptions({ ...virtualizer.options, ...options });
                virtualizer._willUpdate();
                sync();
            });
    });

    $effect(() => {
        width;
        columns;
        if (mounted) untrack(() => virtualizer.measure());
    });

    onMount(() => {
        const cleanup = virtualizer._didMount();
        function layout(): void {
            if (!scrollElement) return;
            width = container.clientWidth;
            columns = Math.max(1, Math.floor((width + 16) / (288 + 16)));
            offset = container.getBoundingClientRect().top - scrollElement.getBoundingClientRect().top + scrollElement.scrollTop - scrollElement.clientTop;
        }
        let frame = 0;
        const observer = new ResizeObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(layout);
        });
        observer.observe(container);
        if (container.parentElement) observer.observe(container.parentElement);
        if (scrollElement) {
            observer.observe(scrollElement);
            scrollElement.scrollTop = 0;
        }
        layout();
        mounted = true;
        return () => {
            observer.disconnect();
            cancelAnimationFrame(frame);
            cleanup();
        };
    });
</script>

<div bind:this={container} class="relative w-full" style:height={height + "px"}>
    {#each rows as row (row.key)}
        <div
            data-index={row.index}
            use:measure={row.index}
            class="absolute left-0 top-0 grid w-full items-start gap-4"
            style:grid-template-columns={"repeat(" + columns + ", minmax(0, 1fr))"}
            style:transform={"translateY(" + (row.start - offset) + "px)"}
        >
            {#each records.slice(row.index * columns, (row.index + 1) * columns) as record (key(record))}
                {@render children(record)}
            {/each}
        </div>
    {/each}
</div>
