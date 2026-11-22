import type { FeedView } from "#src/app/contracts/library.ts";
import { followedFeeds } from "#src/data/library/queries/feeds.ts";
import { feedKey } from "#src/data/models/feed.ts";

import { fromFeedKeys } from "./feeds.ts";
import type { ItemFilter } from "./item-filter.ts";

export function byCategoryFilter(feeds: readonly FeedView[], id: string | null): ItemFilter {
    return fromFeedKeys(
        new Set(
            followedFeeds({ feeds })
                .filter((feed) => feed.status.categoryId === id)
                .map((feed) => feedKey(feed.identity)),
        ),
    );
}
