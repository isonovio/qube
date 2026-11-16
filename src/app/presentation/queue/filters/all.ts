import { feedKey } from "../../../../data/models/feed.ts";
import type { QueueFilter } from "../../../contracts/filters.ts";
import { fromFeedIds } from "../../../services/library/filters.ts";

export function allFilter(): QueueFilter {
    return {
        id: "all",
        fallback: allFilter,
        resolve: ({ feeds }) => ({
            title: "All followed feeds",
            sections: [],
            scope: fromFeedIds(new Set(feeds.filter((feed) => feed.status.followed).map((feed) => feedKey(feed.identity)))),
        }),
    };
}
