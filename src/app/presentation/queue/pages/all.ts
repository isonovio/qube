import type { QueuePage } from "#src/app/contracts/queue-page.ts";
import { allFilter } from "#src/app/services/library/filters/all.ts";

export function allPage(): QueuePage {
    return {
        id: "all",
        fallback: allPage,
        resolve: ({ feeds }) => ({ title: "All followed feeds", sections: [], filter: allFilter(feeds) }),
    };
}
