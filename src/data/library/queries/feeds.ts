import { type AppFeedRecord, type FeedKey, feedKey, type FeedStatus } from "#src/data/models/feed.ts";

export function feedByKey<F extends Pick<AppFeedRecord, "identity">>(library: { readonly feeds: readonly F[] }, key: FeedKey): F | null {
    return library.feeds.find((feed) => feedKey(feed.identity) === key) ?? null;
}

export function followedFeeds<F extends { status: Pick<FeedStatus, "followed"> }>(library: { readonly feeds: readonly F[] }): F[] {
    return library.feeds.filter((feed) => feed.status.followed);
}
