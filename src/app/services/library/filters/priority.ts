import type { ItemFilter } from "#src/app/contracts/item-filter.ts";
import type { FeedView } from "#src/app/contracts/library.ts";
import { followedFeeds } from "#src/data/library/queries/feeds.ts";
import { feedKey } from "#src/data/models/feed.ts";

import { fromFeedKeys } from "./feeds.ts";

export function byPriorityFilter(feeds: readonly FeedView[], priority: number | null): ItemFilter {
    return fromFeedKeys(
        new Set(
            followedFeeds({ feeds })
                .filter((feed) => feed.status.priority === priority)
                .map((feed) => feedKey(feed.identity)),
        ),
    );
}
