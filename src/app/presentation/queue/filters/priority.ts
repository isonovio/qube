import type { QueueFilter } from "../../../contracts/filters.ts";
import { fromFeedIds } from "../../../../data/queries/filters.ts";
import { allFilter } from "./all.ts";

export function priorityFilter(priority: number | null): QueueFilter {
    return {
        id: `priority:${priority}`,
        fallback: allFilter,
        resolve: ({ feeds }) => ({
            title: priority === null ? "Unassigned" : `Priority ${priority}`,
            sections: [],
            scope: fromFeedIds(
                new Set(
                    feeds
                        .filter(
                            (feed) =>
                                feed.preferences.followed &&
                                feed.preferences.priority === priority,
                        )
                        .map((feed) => feed.feed.id),
                ),
            ),
        }),
    };
}
