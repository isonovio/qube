import type { ItemFilter } from "../../contracts/filters.ts";
import { itemKey } from "../../../data/models/item.ts";
import type { ItemView } from "../../contracts/library.ts";

export function fromFeedIds(ids: ReadonlySet<string>): ItemFilter {
    return {
        matches: (item) => item.feeds.some((feed) => ids.has(feed.id)),
    };
}

export function queryItems(items: readonly ItemView[], filter: ItemFilter): ItemView[] {
    return items
        .filter((item) => filter.matches(item))
        .toSorted((a, b) => {
            const first = a.sortTime;
            const second = b.sortTime;
            return first !== second ? (first === null ? 1 : second === null ? -1 : second - first) : itemKey(a.identity).localeCompare(itemKey(b.identity));
        });
}
