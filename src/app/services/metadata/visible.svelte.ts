import { itemKey } from "../../../data/models/item.ts";
import type { ItemView } from "../../contracts/library.ts";

export interface VisibleMetadata {
    readonly states: Readonly<Record<string, { readonly loading: boolean; readonly error: string }>>;
    refresh(record: ItemView, retry?: boolean): Promise<void>;
    visible(record: ItemView, value: boolean): void;
    start(): void;
    dispose(): void;
}

export function createVisibleMetadata(items: () => readonly ItemView[], load: (record: ItemView, retry?: boolean) => Promise<void>): VisibleMetadata {
    const visible = new Set<string>();
    const states = $state<Record<string, { loading: boolean; error: string }>>({});
    let stopped = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    async function refresh(record: ItemView, retry: boolean = false): Promise<void> {
        const id = itemKey(record.identity);
        if (stopped || states[id]?.loading || (!retry && states[id]?.error)) return;
        states[id] = { loading: true, error: "" };
        try {
            await load(record, retry);
        } catch (cause) {
            if (!stopped)
                states[id] = {
                    loading: false,
                    error: cause instanceof Error ? cause.message : "Could not load details.",
                };
        } finally {
            if (!stopped && states[id]) states[id].loading = false;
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
                for (const record of items()) if (visible.has(itemKey(record.identity))) void refresh(record);
            }, 60000);
        },
        dispose(): void {
            stopped = true;
            visible.clear();
            if (timer) clearInterval(timer);
        },
    };
}
