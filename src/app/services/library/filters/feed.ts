import type { ItemFilter } from "#src/app/contracts/item-filter.ts";
import type { FeedView } from "#src/app/contracts/library.ts";
import { followedFeeds } from "#src/data/library/queries/feeds.ts";
import { type FeedKey, feedKey } from "#src/data/models/feed.ts";

import { fromFeedKeys } from "./feeds.ts";

export function byFeedFilter(feeds: readonly FeedView[], key: FeedKey): ItemFilter {
    return fromFeedKeys(
        new Set(
            followedFeeds({ feeds })
                .filter((feed) => feedKey(feed.identity) === key)
                .map((feed) => feedKey(feed.identity)),
        ),
    );
}
