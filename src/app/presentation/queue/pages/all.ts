import type { QueuePage } from "../../../contracts/queue-page.ts";
import { allFilter } from "../../../services/library/filters/all.ts";

export function allPage(): QueuePage {
    return {
        id: "all",
        fallback: allPage,
        resolve: ({ feeds }) => ({ title: "All followed feeds", sections: [], filter: allFilter(feeds) }),
    };
}
