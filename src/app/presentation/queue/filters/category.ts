import { feedKey } from "../../../../data/models/feed.ts";
import type { QueueFilter } from "../../../contracts/filters.ts";
import { fromFeedIds } from "../../../services/library/filters.ts";

export function categoryFilter(id: string | null): QueueFilter {
    return {
        id: `category:${id}`,
        fallback: () => categoryFilter(null),
        resolve({ feeds, categories }) {
            const category = categories.find((category) => category.id === id);
            if (id !== null && !category) return null;
            const members = feeds
                .filter((feed) => feed.status.followed && feed.status.categoryId === id)
                .toSorted(
                    (a, b) =>
                        a.identity.integration.localeCompare(b.identity.integration) ||
                        a.metadata.name.localeCompare(b.metadata.name) ||
                        feedKey(a.identity).localeCompare(feedKey(b.identity)),
                );
            return {
                title: category?.name ?? "Unassigned",
                scope: fromFeedIds(new Set(members.map((feed) => feedKey(feed.identity)))),
                sections: [{ kind: "members", feeds: members }],
            };
        },
    };
}
