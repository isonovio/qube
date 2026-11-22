import type { FeedKey } from "#src/data/models/feed.ts";

import type { ItemFilter } from "./item-filter.ts";

export function fromFeedKeys(keys: ReadonlySet<FeedKey>): ItemFilter {
    return { matches: (item) => item.feeds.some((feed) => keys.has(feed.key)) };
}
