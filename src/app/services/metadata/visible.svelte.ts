import type { LibraryItem } from "../../../data/models/library.ts";

export function createVisibleMetadata(
    items: () => readonly LibraryItem[],
    load: (record: LibraryItem, retry?: boolean) => Promise<void>,
) {
    const visible = new Set<string>();
    const states = $state<Record<string, { loading: boolean; error: string }>>(
        {},
    );
    let stopped = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    async function refresh(
        record: LibraryItem,
        retry: boolean = false,
    ): Promise<void> {
        const id = record.item.id;
        if (stopped || states[id]?.loading || (!retry && states[id]?.error))
            return;
        states[id] = { loading: true, error: "" };
        try {
            await load(record, retry);
        } catch (cause) {
            if (!stopped)
                states[id] = {
                    loading: false,
                    error:
                        cause instanceof Error
                            ? cause.message
                            : "Could not load details.",
                };
        } finally {
            if (!stopped && states[id]) states[id].loading = false;
        }
    }
    return {
        states,
        refresh,
        visible(record: LibraryItem, value: boolean): void {
            if (value) {
                visible.add(record.item.id);
                void refresh(record);
            } else visible.delete(record.item.id);
        },
        start(): void {
            timer = setInterval(() => {
                for (const record of items())
                    if (visible.has(record.item.id)) void refresh(record);
            }, 60000);
        },
        dispose(): void {
            stopped = true;
            visible.clear();
            if (timer) clearInterval(timer);
        },
    };
}
