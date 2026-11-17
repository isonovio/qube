import { followedFeeds } from "../../../../data/library/queries/feeds.ts";
import { feedKey } from "../../../../data/models/feed.ts";
import type { ItemView, FeedView } from "../../../contracts/library.ts";

export type UnwatchedCounts = {
    all: number;
    feeds: Map<string, number>;
    priorities: Map<number | null, number>;
    categories: Map<string | null, number>;
};

export function countUnwatched(items: readonly ItemView[], feeds: readonly FeedView[]): UnwatchedCounts {
    const followed = new Map(followedFeeds({ feeds }).map((record) => [feedKey(record.identity), record.status]));
    const counts: UnwatchedCounts = {
        all: 0,
        feeds: new Map(),
        priorities: new Map(),
        categories: new Map(),
    };
    for (const record of items) {
        if (record.status.state !== "unwatched") continue;
        const feedIds = new Set(record.feeds.map((feed) => feed.id).filter((id) => followed.has(id)));
        if (!feedIds.size) continue;
        counts.all++;
        const groups = new Set<number | null>();
        const categories = new Set<string | null>();
        for (const id of feedIds) {
            counts.feeds.set(id, (counts.feeds.get(id) ?? 0) + 1);
            groups.add(followed.get(id)!.priority);
            categories.add(followed.get(id)!.categoryId);
        }
        for (const category of categories) counts.categories.set(category, (counts.categories.get(category) ?? 0) + 1);
        for (const priority of groups) counts.priorities.set(priority, (counts.priorities.get(priority) ?? 0) + 1);
    }
    return counts;
}
