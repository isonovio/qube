import type { AppItemRecord } from "./item-operations.ts";
import type { AppFeedRecord } from "./feed-operations.ts";

export const priorities = [1, 2, 3, 4, 5, 6, 7] as const;
export type QueueFilter = { type: "all" } | { type: "priority"; priority: number } | { type: "feed"; feedId: string };
export type StatusFilter = "all" | "unwatched" | "watched" | "ignored";
export type FeedGroup = { priority: number | null; feeds: AppFeedRecord[] };

export function videoTime(record: AppItemRecord): number | null {
    const times = [record.item.metadata.publishedAt, ...record.item.parts.map((part) => part.contentChangedAt)]
        .filter((time): time is number => time !== null);
    return times.length ? Math.max(...times) : null;
}

export function groupFeeds(items: AppItemRecord[], feeds: AppFeedRecord[]): FeedGroup[] {
    const linked = new Set(items.flatMap(({ item }) => item.creators.map((feed) => feed.id)));
    const groups = new Map<number | null, AppFeedRecord[]>();
    for (const record of feeds) {
        if (!linked.has(record.feed.id)) continue;
        const priority = record.preferences.priority;
        const group = groups.get(priority) ?? [];
        group.push(record);
        groups.set(priority, group);
    }
    return [...groups].toSorted(([a], [b]) => a === null ? 1 : b === null ? -1 : a - b)
        .map(([priority, group]) => ({ priority, feeds: group.toSorted((a, b) =>
            a.feed.type.localeCompare(b.feed.type) || a.feed.metadata.name.localeCompare(b.feed.metadata.name) || a.feed.id.localeCompare(b.feed.id)) }));
}

export function filterItems(items: AppItemRecord[], feeds: AppFeedRecord[], filter: QueueFilter, status: StatusFilter): AppItemRecord[] {
    const byId = new Map(feeds.map((record) => [record.feed.id, record]));
    return items.filter((record) => {
        if (status === "ignored" && !record.status.ignored) return false;
        if (status === "watched" && !record.status.watched) return false;
        if (status === "unwatched" && (record.status.watched || record.status.ignored)) return false;
        if (filter.type === "all") return true;
        return record.item.creators.some((feed) => filter.type === "feed" ? feed.id === filter.feedId
            : byId.get(feed.id)?.preferences.priority === filter.priority);
    }).toSorted((a, b) => {
        const first = videoTime(a);
        const second = videoTime(b);
        return first !== second ? first === null ? 1 : second === null ? -1 : second - first : a.item.id.localeCompare(b.item.id);
    });
}


export function countStatuses(items: AppItemRecord[]): Record<StatusFilter, number> {
    return {
        all: items.length,
        unwatched: items.filter(({ status }) => !status.watched && !status.ignored).length,
        watched: items.filter(({ status }) => status.watched).length,
        ignored: items.filter(({ status }) => status.ignored).length,
    };
}
