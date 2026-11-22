import type { ItemState } from "#src/data/models/item.ts";

import type { ItemFilter } from "./item-filter.ts";

export function byStatusFilter(state: ItemState | "all"): ItemFilter {
    return { matches: (item) => state === "all" || item.status.state === state };
}
