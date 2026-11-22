import { applyFollowedFeeds } from "../../../data/updates/followings.ts";
import { accountStatus } from "../../../data/queries/account.ts";
import type { Library } from "../../../../../src/data/library/library.ts";
import { feedKey } from "../../../../../src/data/models/feed.ts";
import { fetchAccount } from "../../../api/endpoints/account.ts";
import { fetchFollowings } from "../../../api/endpoints/followings.ts";
import { type BilibiliSession } from "../../../api/endpoints/session.ts";
import { accountIdentity } from "../../../data/models/account.ts";
import { bilibiliUp, type BilibiliCreator } from "../../../data/models/feed.ts";
import { UnknownAccountError } from "../../accounts/unknown-account.ts";

export async function loadFollowings(
    library: Library,
    progress: (loaded: number, total: number) => void,
    shouldStop: () => boolean,
    maxAge: number = 0,
): Promise<{ account: BilibiliSession; count: number } | null> {
    await library.ready();
    const account = await fetchAccount();
    const previous = accountStatus(library, accountIdentity(account.id));
    if (!previous) throw new UnknownAccountError(account);
    const fetchedAt = Date.now();
    if (previous.followings.fetchedAt !== null && fetchedAt - previous.followings.fetchedAt < maxAge) {
        return { account, count: previous.followings.feedIds?.length ?? 0 };
    }
    const feeds = new Map<string, BilibiliCreator>();
    let total: number | undefined;
    for (let page = 1; ; page++) {
        if (shouldStop()) return null;
        const result = await fetchFollowings(account.id, page);
        if (total !== undefined && result.total !== total) throw new Error("The follow list changed during loading. Please retry; saved follows were not changed.");
        total = result.total;
        for (const creator of result.feeds) {
            const feed = bilibiliUp(creator.mid, creator.name, creator.thumbnailUrl);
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
        accountIdentity(account.id),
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
