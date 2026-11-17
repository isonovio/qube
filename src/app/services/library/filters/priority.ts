import type { ItemFilter } from "../../../contracts/item-filter.ts";
import type { FeedView } from "../../../contracts/library.ts";
import { followedFeeds } from "../../../../data/library/queries/feeds.ts";
import { feedKey } from "../../../../data/models/feed.ts";
import { fromFeedIds } from "./feeds.ts";

export function byPriorityFilter(feeds: readonly FeedView[], priority: number | null): ItemFilter {
    return fromFeedIds(
        new Set(
            followedFeeds({ feeds })
                .filter((feed) => feed.status.priority === priority)
                .map((feed) => feedKey(feed.identity)),
        ),
    );
}
