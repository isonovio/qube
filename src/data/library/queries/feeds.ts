import { type AppFeedRecord, feedKey, type FeedStatus } from "#src/data/models/feed.ts";

export function feedById<F extends Pick<AppFeedRecord, "identity">>(library: { readonly feeds: readonly F[] }, id: string): F | null {
    return library.feeds.find((feed) => feedKey(feed.identity) === id) ?? null;
}

export function followedFeeds<F extends { status: Pick<FeedStatus, "followed"> }>(library: { readonly feeds: readonly F[] }): F[] {
    return library.feeds.filter((feed) => feed.status.followed);
}
