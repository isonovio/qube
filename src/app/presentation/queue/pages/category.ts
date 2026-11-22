import { orderFeeds } from "#src/app/services/library/queries/feeds.ts";
import { categoryById } from "#src/data/library/queries/categories.ts";
import { followedFeeds } from "#src/data/library/queries/feeds.ts";
import type { QueuePage } from "#src/app/contracts/queue-page.ts";
import { byCategoryFilter } from "#src/app/services/library/filters/category.ts";

export function categoryPage(id: string | null): QueuePage {
    return {
        id: `category:${id}`,
        fallback: () => categoryPage(null),
        resolve({ feeds, categories }) {
            const category = categoryById({ categories }, id);
            if (id !== null && !category) return null;
            const members = orderFeeds(followedFeeds({ feeds }).filter((feed) => feed.status.categoryId === id));
            return {
                title: category?.name ?? "Unassigned",
                filter: byCategoryFilter(feeds, id),
                sections: [{ kind: "members", feeds: members }],
            };
        },
    };
}
