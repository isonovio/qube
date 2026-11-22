import type { LibraryWriter } from "#src/data/library/updates/records.ts";
import { type AccountKey, accountKey } from "#src/data/models/account.ts";
import { type FeedKey, feedKey } from "#src/data/models/feed.ts";
import type { BilibiliAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import type { BilibiliCreator } from "#integrations/bilibili/data/models/feed.ts";

import { applyAccountUpdate } from "./account.ts";

export async function applyFollowedFeeds(library: LibraryWriter, key: AccountKey, status: BilibiliAccountStatus, feeds: BilibiliCreator[], fetchedAt: number): Promise<void> {
    await applyAccountUpdate(library, key, status, "Account data changed while loading. Please load followed feeds again.", async (records, record) => {
        if (feeds.some((feed) => feed.identity.integration !== "bilibili" || !feed.identity.id)) throw new Error("Invalid feed identity.");
        const keys = new Set(feeds.map((feed) => feedKey(feed.identity)));
        if (keys.size !== feeds.length || status.followings.feedIds.length !== keys.size || status.followings.feedIds.some((key) => !keys.has(key))) {
            throw new Error("Followed feed identities do not match account status.");
        }
        for (const feed of feeds) await records.feedMetadata(feed, fetchedAt);
        const previous = record.status as BilibiliAccountStatus;
        const affected = new Set([...(previous.followings?.feedIds ?? []), ...keys]);
        const followedElsewhere = new Set<FeedKey>();
        for (const other of await records.accounts()) {
            if (other.identity.integration !== "bilibili" || accountKey(other.identity) === key) continue;
            for (const feed of (other.status as Partial<BilibiliAccountStatus>).followings?.feedIds ?? []) followedElsewhere.add(feed);
        }
        for (const target of affected) {
            await records.feed(target, (feed) => {
                if (!feed) throw new Error("A followed feed is missing its preferences.");
                return { ...feed, status: { ...feed.status, followed: keys.has(target) || followedElsewhere.has(target) } };
            });
        }
    });
}
