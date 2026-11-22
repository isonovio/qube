import { itemKey, type AppItemRecord, type ItemState } from "#src/data/models/item.ts";

export function itemById(library: { readonly items: readonly AppItemRecord[] }, id: string): AppItemRecord | null {
    return library.items.find((record) => itemKey(record.identity) === id) ?? null;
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
