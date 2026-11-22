import type { Library } from "#src/data/library/library.ts";
import { type FeedKey, feedKey } from "#src/data/models/feed.ts";
import { fetchFollowedFeedPage } from "#integrations/bilibili/api/adapters/followings/page.ts";
import { fetchAccount } from "#integrations/bilibili/api/endpoints/account.ts";
import { type BilibiliSession } from "#integrations/bilibili/api/endpoints/session.ts";
import { UnknownAccountError } from "#integrations/bilibili/app/accounts/unknown-account.ts";
import { bilibiliAccountKey } from "#integrations/bilibili/data/models/account.ts";
import type { BilibiliCreator } from "#integrations/bilibili/data/models/feed.ts";
import { accountStatus } from "#integrations/bilibili/data/queries/account.ts";
import { applyFollowedFeeds } from "#integrations/bilibili/data/updates/followings.ts";

export async function loadFollowings(
    library: Library,
    progress: (loaded: number, total: number) => void,
    shouldStop: () => boolean,
    maxAge: number = 0,
): Promise<{ account: BilibiliSession; count: number } | null> {
    await library.ready();
    const account = await fetchAccount();
    const previous = accountStatus(library, bilibiliAccountKey(account.id));
    if (!previous) throw new UnknownAccountError(account);
    const fetchedAt = Date.now();
    if (previous.followings.fetchedAt !== null && fetchedAt - previous.followings.fetchedAt < maxAge) {
        return { account, count: previous.followings.feedIds.length };
    }
    const feeds = new Map<FeedKey, BilibiliCreator>();
    let total: number | undefined;
    for (let page = 1; ; page++) {
        if (shouldStop()) return null;
        const result = await fetchFollowedFeedPage(account.id, page);
        if (total !== undefined && result.total !== total) throw new Error("The follow list changed during loading. Please retry; saved follows were not changed.");
        total = result.total;
        for (const feed of result.feeds) {
            if (feeds.has(feedKey(feed.identity))) throw new Error("Bilibili repeated a followed creator. Please retry; saved follows were not changed.");
            feeds.set(feedKey(feed.identity), feed);
        }
        if (feeds.size > total || (!result.feeds.length && feeds.size < total)) {
            throw new Error("Bilibili returned an incomplete follow list. Saved follows were not changed.");
        }
        const current = await fetchAccount();
        if (current.id !== account.id) throw new Error("The Bilibili account changed. Saved follows were not changed.");
        progress(feeds.size, total);
        if (shouldStop()) return null;
        if (feeds.size === total) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await applyFollowedFeeds(
        library,
        bilibiliAccountKey(account.id),
        {
            ...previous,
            revision: previous.revision + 1,
            followings: { ...previous.followings, feedIds: [...feeds.keys()], fetchedAt },
        },
        [...feeds.values()],
        fetchedAt,
    );
    return { account, count: feeds.size };
}
