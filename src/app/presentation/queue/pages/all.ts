import { allFilter } from "#src/app/services/library/filters/all.ts";

import type { QueuePage } from "./page.ts";

export function allPage(): QueuePage {
    return {
        id: "all",
        fallback: allPage,
        resolve: ({ feeds }) => ({ title: "All followed feeds", sections: [], filter: allFilter(feeds) }),
    };
}
