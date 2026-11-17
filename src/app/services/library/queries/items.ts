import type { ItemFilter } from "../../../contracts/item-filter.ts";
import { itemKey } from "../../../../data/models/item.ts";
import type { ItemView } from "../../../contracts/library.ts";

export function filterItems(items: readonly ItemView[], ...filters: readonly ItemFilter[]): ItemView[] {
    return items.filter((item) => filters.every((filter) => filter.matches(item)));
}

export function sortItems(items: readonly ItemView[]): ItemView[] {
    return items.toSorted((a, b) => {
        const first = a.sortTime;
        const second = b.sortTime;
        return first !== second ? (first === null ? 1 : second === null ? -1 : second - first) : itemKey(a.identity).localeCompare(itemKey(b.identity));
    });
}
