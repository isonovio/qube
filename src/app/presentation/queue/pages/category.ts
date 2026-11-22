import type { FeedView } from "#src/app/contracts/library.ts";
import { orderFeeds } from "#src/app/queries/feeds.ts";
import { followedFeedsFilter } from "#src/app/queries/items.ts";
import { categoryById } from "#src/data/library/queries/categories.ts";
import { followedFeeds } from "#src/data/library/queries/feeds.ts";

import type { QueuePage } from "./page.ts";

export function categoryPage(id: string | null): QueuePage {
    return {
        id: `category:${id}`,
        fallback: () => categoryPage(null),
        resolve({ feeds, categories }) {
            const category = categoryById({ categories }, id);
            if (id !== null && !category) return null;
            const inCategory = (feed: FeedView) => feed.status.categoryId === id;
            return {
                title: category?.name ?? "Unassigned",
                filter: followedFeedsFilter(feeds, inCategory),
                sections: [{ kind: "members", feeds: orderFeeds(followedFeeds({ feeds }).filter(inCategory)) }],
            };
        },
    };
}
