import type { ItemView } from "#src/app/contracts/library.ts";
import { errorMessage } from "#src/app/services/operations/operation.svelte.ts";
import { minute } from "#src/data/duration.ts";
import { type ItemKey, itemKey } from "#src/data/models/item.ts";

export interface VisibleMetadata {
    readonly states: Readonly<Record<string, { readonly loading: boolean; readonly error: string }>>;
    refresh(record: ItemView, retry?: boolean): Promise<void>;
    visible(record: ItemView, value: boolean): void;
    start(): void;
    dispose(): void;
}

export function createVisibleMetadata(library: { readonly items: readonly ItemView[] }, details: { ensure(record: ItemView, retry?: boolean): Promise<void> }): VisibleMetadata {
    const visible = new Set<ItemKey>();
    const states = $state<Record<string, { loading: boolean; error: string }>>({});
    let stopped = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    async function refresh(record: ItemView, retry: boolean = false): Promise<void> {
        const key = itemKey(record.identity);
        if (stopped || states[key]?.loading || (!retry && states[key]?.error)) return;
        states[key] = { loading: true, error: "" };
        try {
            await details.ensure(record, retry);
        } catch (cause) {
            if (!stopped)
                states[key] = {
                    loading: false,
                    error: errorMessage(cause, "Could not load details."),
                };
        } finally {
            if (!stopped && states[key]) states[key].loading = false;
        }
    }
    return {
        states,
        refresh,
        visible(record: ItemView, value: boolean): void {
            if (value) {
                visible.add(itemKey(record.identity));
                void refresh(record);
            } else visible.delete(itemKey(record.identity));
        },
        start(): void {
            timer = setInterval(() => {
                for (const record of library.items) if (visible.has(itemKey(record.identity))) void refresh(record);
            }, minute);
        },
        dispose(): void {
            stopped = true;
            visible.clear();
            if (timer) clearInterval(timer);
        },
    };
}
