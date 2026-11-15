import type { QueueFilter } from "../../../contracts/filters.ts";
import { fromFeedIds } from "../../../../data/queries/filters.ts";

export function allFilter(): QueueFilter {
    return {
        id: "all",
        fallback: allFilter,
        resolve: ({ feeds }) => ({
            title: "All followed feeds",
            sections: [],
            scope: fromFeedIds(
                new Set(
                    feeds
                        .filter((feed) => feed.preferences.followed)
                        .map((feed) => feed.feed.id),
                ),
            ),
        }),
    };
}
