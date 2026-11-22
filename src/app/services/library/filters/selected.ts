import { type ItemKey, itemKey } from "#src/data/models/item.ts";

import type { ItemFilter } from "./item-filter.ts";

export function selectedItemsFilter(keys: ReadonlySet<ItemKey>): ItemFilter {
    return { matches: (item) => keys.has(itemKey(item.identity)) };
}
