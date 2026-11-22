import type { ItemFilter } from "#src/app/contracts/item-filter.ts";

export function fromFeedIds(ids: ReadonlySet<string>): ItemFilter {
    return { matches: (item) => item.feeds.some((feed) => ids.has(feed.id)) };
}
