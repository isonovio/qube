import type { ItemFilter } from "../../../contracts/item-filter.ts";
import type { ItemState } from "../../../../data/models/item.ts";

export function byStatusFilter(state: ItemState | "all"): ItemFilter {
    return { matches: (item) => state === "all" || item.status.state === state };
}
