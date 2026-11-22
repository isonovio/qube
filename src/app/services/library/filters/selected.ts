import type { ItemFilter } from "#src/app/contracts/item-filter.ts";
import { itemKey } from "#src/data/models/item.ts";

export function selectedItemsFilter(ids: ReadonlySet<string>): ItemFilter {
    return { matches: (item) => ids.has(itemKey(item.identity)) };
}
