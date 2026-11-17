import type { ItemFilter } from "../../../contracts/item-filter.ts";
import { itemKey } from "../../../../data/models/item.ts";

export function selectedItemsFilter(ids: ReadonlySet<string>): ItemFilter {
    return { matches: (item) => ids.has(itemKey(item.identity)) };
}
