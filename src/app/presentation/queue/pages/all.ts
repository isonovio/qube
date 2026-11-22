import { followedFeedsFilter } from "#src/app/queries/items.ts";

import type { QueuePage } from "./page.ts";

export function allPage(): QueuePage {
    return {
        id: "all",
        fallback: allPage,
        resolve: ({ feeds }) => ({ title: "All followed feeds", sections: [], filter: followedFeedsFilter(feeds) }),
    };
}
