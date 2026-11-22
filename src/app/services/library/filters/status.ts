import type { ItemFilter } from "#src/app/contracts/item-filter.ts";
import type { ItemState } from "#src/data/models/item.ts";

export function byStatusFilter(state: ItemState | "all"): ItemFilter {
    return { matches: (item) => state === "all" || item.status.state === state };
}
