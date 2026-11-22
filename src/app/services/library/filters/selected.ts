import type { ItemFilter } from "#src/app/contracts/item-filter.ts";
import { type ItemKey, itemKey } from "#src/data/models/item.ts";

export function selectedItemsFilter(keys: ReadonlySet<ItemKey>): ItemFilter {
    return { matches: (item) => keys.has(itemKey(item.identity)) };
}
