import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import { followedFeeds } from "#src/data/library/queries/feeds.ts";
import { feedKey } from "#src/data/models/feed.ts";
import { type ItemKey, itemKey, type ItemState } from "#src/data/models/item.ts";

export type ItemFilter = (item: ItemView) => boolean;

// Items that appear in at least one followed feed, counting only the followed feeds that `accepts` keeps.
export function followedFeedsFilter(feeds: readonly FeedView[], accepts: (feed: FeedView) => boolean = () => true): ItemFilter {
    const keys = new Set(
        followedFeeds({ feeds })
            .filter(accepts)
            .map((feed) => feedKey(feed.identity)),
    );
    return (item) => item.feeds.some((feed) => keys.has(feed.key));
}

export function searchFilter(text: string): ItemFilter {
    return (item) => item.metadata.title.includes(text);
}

export function byStatusFilter(state: ItemState | "all"): ItemFilter {
    return (item) => state === "all" || item.status.state === state;
}

export function selectedItemsFilter(keys: ReadonlySet<ItemKey>): ItemFilter {
    return (item) => keys.has(itemKey(item.identity));
}

export function filterItems(items: readonly ItemView[], ...filters: readonly ItemFilter[]): ItemView[] {
    return items.filter((item) => filters.every((matches) => matches(item)));
}

export function sortItems(items: readonly ItemView[]): ItemView[] {
    return items.toSorted((a, b) => {
        const first = a.sortTime;
        const second = b.sortTime;
        return first !== second ? (first === null ? 1 : second === null ? -1 : second - first) : itemKey(a.identity).localeCompare(itemKey(b.identity));
    });
}
