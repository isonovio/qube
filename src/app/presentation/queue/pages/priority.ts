import { followedFeedsFilter } from "#src/app/queries/items.ts";

import { allPage } from "./all.ts";
import type { QueuePage } from "./page.ts";

export function priorityPage(priority: number | null): QueuePage {
    return {
        id: `priority:${priority}`,
        fallback: allPage,
        resolve: ({ feeds }) => ({
            title: priority === null ? "Unassigned" : `Priority ${priority}`,
            sections: [],
            filter: followedFeedsFilter(feeds, (feed) => feed.status.priority === priority),
        }),
    };
}
