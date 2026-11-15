import { fetchAccount, type BilibiliSession } from "../apis/account.ts";
import { UnknownAccountError } from "./account-history.ts";
import { fetchFollowings } from "../apis/followings.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import { bilibiliUp, type BilibiliUp } from "../models/feed.ts";

export interface FollowingsAccess {
    loadAccountStatus(
        account: BilibiliSession,
    ): Promise<BilibiliAccountStatus | null>;
    applyUpdates(
        status: BilibiliAccountStatus,
        feeds: BilibiliUp[],
        fetchedAt: number,
    ): Promise<void>;
}

export async function loadFollowings(
    access: FollowingsAccess,
    progress: (loaded: number, total: number) => void,
    shouldStop: () => boolean,
    maxAge: number = 0,
): Promise<{ account: BilibiliSession; count: number } | null> {
    const account = await fetchAccount();
    const previous = await access.loadAccountStatus(account);
    if (!previous) throw new UnknownAccountError(account);
    const fetchedAt = Date.now();
    if (
        previous.followingsFetchedAt !== undefined &&
        fetchedAt - previous.followingsFetchedAt < maxAge
    ) {
        return { account, count: previous.followedFeedIds?.length ?? 0 };
    }
    const feeds = new Map<string, BilibiliUp>();
    let total: number | undefined;
    for (let page = 1; ; page++) {
        if (shouldStop()) return null;
        const result = await fetchFollowings(account.id, page);
        if (total !== undefined && result.total !== total)
            throw new Error(
                "The follow list changed during loading. Please retry; saved follows were not changed.",
            );
        total = result.total;
        for (const creator of result.feeds) {
            const feed = bilibiliUp(
                creator.mid,
                creator.name,
                creator.thumbnailUrl,
            );
            if (feeds.has(feed.id))
                throw new Error(
                    "Bilibili repeated a followed creator. Please retry; saved follows were not changed.",
                );
            feeds.set(feed.id, feed);
        }
        if (
            feeds.size > total ||
            (!result.feeds.length && feeds.size < total)
        ) {
            throw new Error(
                "Bilibili returned an incomplete follow list. Saved follows were not changed.",
            );
        }
        const current = await fetchAccount();
        if (current.id !== account.id)
            throw new Error(
                "The Bilibili account changed. Saved follows were not changed.",
            );
        progress(feeds.size, total);
        if (shouldStop()) return null;
        if (feeds.size === total) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await access.applyUpdates(
        {
            ...previous,
            revision: previous.revision + 1,
            followedFeedIds: [...feeds.keys()],
            followingsFetchedAt: fetchedAt,
        },
        [...feeds.values()],
        fetchedAt,
    );
    return { account, count: feeds.size };
}
