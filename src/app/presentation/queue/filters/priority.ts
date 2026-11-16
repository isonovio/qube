import { feedKey } from "../../../../data/models/feed.ts";
import type { QueueFilter } from "../../../contracts/filters.ts";
import { fromFeedIds } from "../../../services/library/filters.ts";
import { allFilter } from "./all.ts";

export function priorityFilter(priority: number | null): QueueFilter {
    return {
        id: `priority:${priority}`,
        fallback: allFilter,
        resolve: ({ feeds }) => ({
            title: priority === null ? "Unassigned" : `Priority ${priority}`,
            sections: [],
            scope: fromFeedIds(new Set(feeds.filter((feed) => feed.status.followed && feed.status.priority === priority).map((feed) => feedKey(feed.identity)))),
        }),
    };
}
