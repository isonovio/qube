import { feedKey, type AppFeedRecord, type FeedStatus } from "../../models/feed.ts";

export function feedById<F extends Pick<AppFeedRecord, "identity">>(library: { readonly feeds: readonly F[] }, id: string): F | null {
    return library.feeds.find((feed) => feedKey(feed.identity) === id) ?? null;
}

export function followedFeeds<F extends { status: Pick<FeedStatus, "followed"> }>(library: { readonly feeds: readonly F[] }): F[] {
    return library.feeds.filter((feed) => feed.status.followed);
}

export function sortedFeeds<F extends Pick<AppFeedRecord, "identity" | "metadata">>(library: { readonly feeds: readonly F[] }): F[] {
    return library.feeds.toSorted((a, b) => a.metadata.name.localeCompare(b.metadata.name) || feedKey(a.identity).localeCompare(feedKey(b.identity)));
}
