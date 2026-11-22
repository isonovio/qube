import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import { followedFeeds } from "#src/data/library/queries/feeds.ts";
import { type FeedKey, feedKey } from "#src/data/models/feed.ts";

export type UnwatchedCounts = {
    all: number;
    feeds: Map<FeedKey, number>;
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
        const feedKeys = new Set(record.feeds.map((feed) => feed.key).filter((key) => followed.has(key)));
        if (!feedKeys.size) continue;
        counts.all++;
        const groups = new Set<number | null>();
        const categories = new Set<string | null>();
        for (const key of feedKeys) {
            counts.feeds.set(key, (counts.feeds.get(key) ?? 0) + 1);
            groups.add(followed.get(key)!.priority);
            categories.add(followed.get(key)!.categoryId);
        }
        for (const category of categories) counts.categories.set(category, (counts.categories.get(category) ?? 0) + 1);
        for (const priority of groups) counts.priorities.set(priority, (counts.priorities.get(priority) ?? 0) + 1);
    }
    return counts;
}
