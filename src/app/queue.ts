import type { AppItemRecord } from "./item-operations.ts";
import type { AppFeedRecord } from "./feed-operations.ts";

export const priorities = [1, 2, 3, 4, 5, 6, 7, null] as const;
export type QueueFilter = { type: "all" } | { type: "priority"; priority: number | null } | { type: "feed"; feedId: string } | { type: "category"; categoryId: string | null };
export type StatusFilter = "all" | "unwatched" | "watched" | "watch_later" | "ignored";
export type FeedGroup = { priority: number | null; feeds: AppFeedRecord[] };
export type UnwatchedCounts = { all: number; feeds: Map<string, number>; priorities: Map<number | null, number>; categories: Map<string | null, number> };

export function countUnwatched(items: AppItemRecord[], feeds: AppFeedRecord[]): UnwatchedCounts {
    const followed = new Map(feeds.filter((record) => record.preferences.followed).map((record) => [record.feed.id, record.preferences]));
    const counts: UnwatchedCounts = { all: 0, feeds: new Map(), priorities: new Map(), categories: new Map() };
    for (const record of items) {
        if (record.status.state !== "unwatched") continue;
        const feedIds = new Set(record.item.creators.map((feed) => feed.id).filter((id) => followed.has(id)));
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

export function videoTime(record: AppItemRecord): number | null {
    const times = [record.item.metadata.publishedAt, ...record.item.parts.map((part) => part.contentChangedAt)]
        .filter((time): time is number => time !== null);
    return times.length ? Math.max(...times) : null;
}

export function groupFeeds(feeds: AppFeedRecord[]): FeedGroup[] {
    const groups = new Map<number | null, AppFeedRecord[]>();
    for (const record of feeds) {
        if (!record.preferences.followed) continue;
        const priority = record.preferences.priority;
        const group = groups.get(priority) ?? [];
        group.push(record);
        groups.set(priority, group);
    }
    return [...groups].toSorted(([a], [b]) => a === null ? 1 : b === null ? -1 : a - b)
        .map(([priority, group]) => ({ priority, feeds: group.toSorted((a, b) =>
            a.feed.type.localeCompare(b.feed.type) || a.feed.metadata.name.localeCompare(b.feed.metadata.name) || a.feed.id.localeCompare(b.feed.id)) }));
}

export function filterFeeds(feeds: AppFeedRecord[], filter: QueueFilter): AppFeedRecord[] {
    return feeds.filter((record) => record.preferences.followed && (
        filter.type === "all" || (filter.type === "priority" ? record.preferences.priority === filter.priority
            : filter.type === "category" ? record.preferences.categoryId === filter.categoryId : record.feed.id === filter.feedId)
    ));
}

export function filterItems(items: AppItemRecord[], feeds: AppFeedRecord[], filter: QueueFilter, status: StatusFilter): AppItemRecord[] {
    const feedIds = new Set(filterFeeds(feeds, filter).map((record) => record.feed.id));
    return items.filter((record) => {
        if (status !== "all" && record.status.state !== status) return false;
        return record.item.creators.some((feed) => feedIds.has(feed.id));
    }).toSorted((a, b) => {
        const first = videoTime(a);
        const second = videoTime(b);
        return first !== second ? first === null ? 1 : second === null ? -1 : second - first : a.item.id.localeCompare(b.item.id);
    });
}


export function countStatuses(items: AppItemRecord[]): Record<StatusFilter, number> {
    return {
        all: items.length,
        unwatched: items.filter(({ status }) => status.state === "unwatched").length,
        watch_later: items.filter(({ status }) => status.state === "watch_later").length,
        watched: items.filter(({ status }) => status.state === "watched").length,
        ignored: items.filter(({ status }) => status.state === "ignored").length,
    };
}
