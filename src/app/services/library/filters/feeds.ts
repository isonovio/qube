import type { ItemFilter } from "#src/app/contracts/item-filter.ts";
import type { FeedKey } from "#src/data/models/feed.ts";

export function fromFeedKeys(keys: ReadonlySet<FeedKey>): ItemFilter {
    return { matches: (item) => item.feeds.some((feed) => keys.has(feed.key)) };
}
