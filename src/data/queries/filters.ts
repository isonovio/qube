import type { LibraryItem } from "../models/library.ts";

export interface ItemFilter {
    matches(item: LibraryItem): boolean;
}

export function fromFeedIds(ids: ReadonlySet<string>): ItemFilter {
    return {
        matches: (item) => item.summary.feeds.some((feed) => ids.has(feed.id)),
    };
}

export function queryItems(
    items: readonly LibraryItem[],
    filter: ItemFilter,
): LibraryItem[] {
    return items
        .filter((item) => filter.matches(item))
        .toSorted((a, b) => {
            const first = a.summary.sortTime;
            const second = b.summary.sortTime;
            return first !== second
                ? first === null
                    ? 1
                    : second === null
                      ? -1
                      : second - first
                : a.item.id.localeCompare(b.item.id);
        });
}
