import type { ItemFilter } from "#src/app/contracts/item-filter.ts";

export function searchFilter(text: string): ItemFilter {
    return { matches: (item) => item.metadata.title.includes(text) };
}
