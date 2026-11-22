import { type AppItemRecord, type ItemKey, itemKey, type ItemState } from "#src/data/models/item.ts";

export function itemByKey(library: { readonly items: readonly AppItemRecord[] }, key: ItemKey): AppItemRecord | null {
    return library.items.find((record) => itemKey(record.identity) === key) ?? null;
}

export function countStatuses(library: { readonly items: readonly AppItemRecord[] }): Record<"all" | ItemState, number> {
    const counts: Record<"all" | ItemState, number> = {
        all: library.items.length,
        unwatched: 0,
        watch_later: 0,
        watched: 0,
        ignored: 0,
    };
    for (const record of library.items) counts[record.status.state]++;
    return counts;
}
