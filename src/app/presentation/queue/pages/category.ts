import { orderFeeds } from "../../../services/library/queries/feeds.ts";
import { categoryById } from "../../../../data/library/queries/categories.ts";
import { followedFeeds } from "../../../../data/library/queries/feeds.ts";
import type { QueuePage } from "../../../contracts/queue-page.ts";
import { byCategoryFilter } from "../../../services/library/filters/category.ts";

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
