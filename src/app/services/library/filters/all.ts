import type { ItemFilter } from "#src/app/contracts/item-filter.ts";
import type { FeedView } from "#src/app/contracts/library.ts";
import { followedFeeds } from "#src/data/library/queries/feeds.ts";
import { feedKey } from "#src/data/models/feed.ts";

import { fromFeedKeys } from "./feeds.ts";

export function allFilter(feeds: readonly FeedView[]): ItemFilter {
    return fromFeedKeys(new Set(followedFeeds({ feeds }).map((feed) => feedKey(feed.identity))));
}
