import type { QueueFilter } from "../../../contracts/filters.ts";
import { fromFeedIds } from "../../../../data/queries/filters.ts";

export function categoryFilter(id: string | null): QueueFilter {
    return {
        id: `category:${id}`,
        fallback: () => categoryFilter(null),
        resolve({ feeds, categories }) {
            const category = categories.find((category) => category.id === id);
            if (id !== null && !category) return null;
            const members = feeds
                .filter(
                    (feed) =>
                        feed.preferences.followed &&
                        feed.preferences.categoryId === id,
                )
                .toSorted(
                    (a, b) =>
                        a.feed.type.localeCompare(b.feed.type) ||
                        a.feed.metadata.name.localeCompare(
                            b.feed.metadata.name,
                        ) ||
                        a.feed.id.localeCompare(b.feed.id),
                );
            return {
                title: category?.name ?? "Unassigned",
                scope: fromFeedIds(
                    new Set(members.map((feed) => feed.feed.id)),
                ),
                sections: [{ kind: "members", feeds: members }],
            };
        },
    };
}
