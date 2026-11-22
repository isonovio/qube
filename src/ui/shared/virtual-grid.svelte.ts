import { elementScroll, observeElementOffset, observeElementRect, type VirtualItem, Virtualizer } from "@tanstack/virtual-core";
import { onMount, untrack } from "svelte";

export const gridGap = 16;
export const gridMinColumnWidth = 288;
const gridEstimatedMetadataHeight = 160;

export interface VirtualGridController {
    readonly columns: number;
    readonly offset: number;
    readonly rows: readonly VirtualItem[];
    readonly height: number;
    measure(node: HTMLDivElement, index: number): { update(): void; destroy(): void };
}

interface GridOptions<T> {
    records: readonly T[];
    scrollElement: HTMLElement | null;
    key(record: T): string;
}

export function createVirtualGridController<T>(getOptions: () => GridOptions<T>, getContainer: () => HTMLDivElement): VirtualGridController {
    const records = $derived(getOptions().records);
    const scrollElement = $derived(getOptions().scrollElement);
    const key = $derived(getOptions().key);
    let columns = $state(1);
    let width = $state(gridMinColumnWidth);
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
        const rowKeys = Array.from({ length: count }, (_, index) => records.slice(index * columns, (index + 1) * columns).map(key)).map((keys) => JSON.stringify(keys));
        const estimate = (((width - (columns - 1) * gridGap) / columns) * 9) / 16 + gridEstimatedMetadataHeight;
        const element = scrollElement;
        const options = {
            count,
            scrollMargin: offset,
            getScrollElement: () => element,
            estimateSize: () => estimate,
            getItemKey: (index: number) => rowKeys[index]!,
            gap: gridGap,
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
        void width;
        void columns;
        if (mounted) untrack(() => virtualizer.measure());
    });

    onMount(() => {
        const container = getContainer();
        const cleanup = virtualizer._didMount();
        function layout(): void {
            if (!scrollElement) return;
            width = container.clientWidth;
            columns = Math.max(1, Math.floor((width + gridGap) / (gridMinColumnWidth + gridGap)));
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
    return {
        get columns() {
            return columns;
        },
        get offset() {
            return offset;
        },
        get rows() {
            return rows;
        },
        get height() {
            return height;
        },
        measure,
    };
}
