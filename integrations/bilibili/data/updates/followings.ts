import type { LibraryWriter } from "#src/data/library/updates/records.ts";
import { type AccountKey, accountKey } from "#src/data/models/account.ts";
import { type FeedKey, feedKey } from "#src/data/models/feed.ts";
import { type BilibiliAccountStatus, normalizeAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import type { BilibiliCreator } from "#integrations/bilibili/data/models/feed.ts";
import { isBilibili } from "#integrations/bilibili/data/models/integration.ts";

import { applyAccountUpdate } from "./account.ts";

export async function applyFollowedFeeds(
    library: LibraryWriter,
    key: AccountKey,
    status: BilibiliAccountStatus,
    feeds: BilibiliCreator[],
    fetchedAt: number,
): Promise<BilibiliAccountStatus> {
    return applyAccountUpdate(library, key, status, "Account data changed while loading. Please load followed feeds again.", async (records, record) => {
        if (feeds.some((feed) => !isBilibili(feed.identity) || !feed.identity.id)) throw new Error("Invalid feed identity.");
        const keys = new Set(feeds.map((feed) => feedKey(feed.identity)));
        if (keys.size !== feeds.length || status.followings.feedIds.length !== keys.size || status.followings.feedIds.some((key) => !keys.has(key))) {
            throw new Error("Followed feed identities do not match account status.");
        }
        for (const feed of feeds) await records.feedMetadata(feed, fetchedAt);
        const affected = new Set([...normalizeAccountStatus(record.status).followings.feedIds, ...keys]);
        const followedElsewhere = new Set<FeedKey>();
        for (const other of await records.accounts()) {
            if (!isBilibili(other.identity) || accountKey(other.identity) === key) continue;
            for (const feed of normalizeAccountStatus(other.status).followings.feedIds) followedElsewhere.add(feed);
        }
        for (const target of affected) {
            await records.feed(target, (feed) => {
                if (!feed) throw new Error("A followed feed is missing its preferences.");
                return { ...feed, status: { ...feed.status, followed: keys.has(target) || followedElsewhere.has(target) } };
            });
        }
    });
}
