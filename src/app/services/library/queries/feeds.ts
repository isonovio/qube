import { followedFeeds } from "../../../../data/library/queries/feeds.ts";
import { feedKey } from "../../../../data/models/feed.ts";
import type { FeedView } from "../../../contracts/library.ts";

export type FeedGroup = { priority: number | null; feeds: FeedView[] };

export function orderFeeds(feeds: readonly FeedView[]): FeedView[] {
    return feeds.toSorted(
        (a, b) =>
            a.identity.integration.localeCompare(b.identity.integration) ||
            a.metadata.name.localeCompare(b.metadata.name) ||
            feedKey(a.identity).localeCompare(feedKey(b.identity)),
    );
}

export function groupFeeds(feeds: readonly FeedView[]): FeedGroup[] {
    const groups = new Map<number | null, FeedView[]>();
    for (const record of followedFeeds({ feeds })) {
        const priority = record.status.priority;
        const group = groups.get(priority) ?? [];
        group.push(record);
        groups.set(priority, group);
    }
    return [...groups]
        .toSorted(([a], [b]) => (a === null ? 1 : b === null ? -1 : a - b))
        .map(([priority, group]) => ({
            priority,
            feeds: orderFeeds(group),
        }));
}
