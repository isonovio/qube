import type { ItemFilter } from "#src/app/contracts/item-filter.ts";
import type { FeedView } from "#src/app/contracts/library.ts";
import { followedFeeds } from "#src/data/library/queries/feeds.ts";
import { feedKey } from "#src/data/models/feed.ts";

import { fromFeedKeys } from "./feeds.ts";

export function byCategoryFilter(feeds: readonly FeedView[], id: string | null): ItemFilter {
    return fromFeedKeys(
        new Set(
            followedFeeds({ feeds })
                .filter((feed) => feed.status.categoryId === id)
                .map((feed) => feedKey(feed.identity)),
        ),
    );
}
