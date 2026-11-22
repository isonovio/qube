import { byPriorityFilter } from "#src/app/services/library/filters/priority.ts";

import { allPage } from "./all.ts";
import type { QueuePage } from "./page.ts";

export function priorityPage(priority: number | null): QueuePage {
    return {
        id: `priority:${priority}`,
        fallback: allPage,
        resolve: ({ feeds }) => ({ title: priority === null ? "Unassigned" : `Priority ${priority}`, sections: [], filter: byPriorityFilter(feeds, priority) }),
    };
}
