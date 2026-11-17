import type { ItemFilter } from "../../../contracts/item-filter.ts";
import type { FeedView } from "../../../contracts/library.ts";
import { followedFeeds } from "../../../../data/library/queries/feeds.ts";
import { feedKey } from "../../../../data/models/feed.ts";
import { fromFeedIds } from "./feeds.ts";

export function byFeedFilter(feeds: readonly FeedView[], id: string): ItemFilter {
    return fromFeedIds(
        new Set(
            followedFeeds({ feeds })
                .filter((feed) => feedKey(feed.identity) === id)
                .map((feed) => feedKey(feed.identity)),
        ),
    );
}
