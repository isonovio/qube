import { feedKey } from "../models/feed.ts";
import type { LibraryItem as AppItemRecord, LibraryFeed as AppFeedRecord } from "../models/library.ts";

export const priorities = [1, 2, 3, 4, 5, 6, 7, null] as const;
export type StatusFilter = "all" | "unwatched" | "watched" | "watch_later" | "ignored";
export type FeedGroup = { priority: number | null; feeds: AppFeedRecord[] };
export type UnwatchedCounts = {
    all: number;
    feeds: Map<string, number>;
    priorities: Map<number | null, number>;
    categories: Map<string | null, number>;
};

export function countUnwatched(items: AppItemRecord[], feeds: AppFeedRecord[]): UnwatchedCounts {
    const followed = new Map(feeds.filter((record) => record.status.followed).map((record) => [feedKey(record.identity), record.status]));
    const counts: UnwatchedCounts = {
        all: 0,
        feeds: new Map(),
        priorities: new Map(),
        categories: new Map(),
    };
    for (const record of items) {
        if (record.status.state !== "unwatched") continue;
        const feedIds = new Set(record.summary.feeds.map((feed) => feed.id).filter((id) => followed.has(id)));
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

export function groupFeeds(feeds: AppFeedRecord[]): FeedGroup[] {
    const groups = new Map<number | null, AppFeedRecord[]>();
    for (const record of feeds) {
        if (!record.status.followed) continue;
        const priority = record.status.priority;
        const group = groups.get(priority) ?? [];
        group.push(record);
        groups.set(priority, group);
    }
    return [...groups]
        .toSorted(([a], [b]) => (a === null ? 1 : b === null ? -1 : a - b))
        .map(([priority, group]) => ({
            priority,
            feeds: group.toSorted(
                (a, b) =>
                    a.identity.integration.localeCompare(b.identity.integration) ||
                    a.metadata.name.localeCompare(b.metadata.name) ||
                    feedKey(a.identity).localeCompare(feedKey(b.identity)),
            ),
        }));
}

export function countStatuses(items: AppItemRecord[]): Record<StatusFilter, number> {
    const counts: Record<StatusFilter, number> = {
        all: items.length,
        unwatched: 0,
        watch_later: 0,
        watched: 0,
        ignored: 0,
    };
    for (const record of items) counts[record.status.state]++;
    return counts;
}
