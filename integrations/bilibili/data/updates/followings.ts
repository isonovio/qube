import type { LibraryWriter } from "#src/data/library/updates/records.ts";
import type { AccountIdentity } from "#src/data/models/account.ts";
import { feedKey } from "#src/data/models/feed.ts";
import type { BilibiliAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import type { BilibiliCreator } from "#integrations/bilibili/data/models/feed.ts";

import { applyAccountUpdate } from "./account.ts";

export async function applyFollowedFeeds(
    library: LibraryWriter,
    identity: AccountIdentity,
    status: BilibiliAccountStatus,
    feeds: BilibiliCreator[],
    fetchedAt: number,
): Promise<void> {
    await applyAccountUpdate(library, identity, status, "Account data changed while loading. Please load followed feeds again.", async (records, record) => {
        if (feeds.some((feed) => feed.identity.integration !== "bilibili" || !feed.identity.id)) throw new Error("Invalid feed identity.");
        const ids = new Set(feeds.map((feed) => feedKey(feed.identity)));
        if (ids.size !== feeds.length || status.followings.feedIds.length !== ids.size || status.followings.feedIds.some((id) => !ids.has(id))) {
            throw new Error("Followed feed identities do not match account status.");
        }
        for (const feed of feeds) await records.feedMetadata(feed, fetchedAt);
        const previous = record.status as BilibiliAccountStatus;
        const affected = new Set([...(previous.followings?.feedIds ?? []), ...ids]);
        const followedElsewhere = new Set<string>();
        for (const other of await records.accounts()) {
            if (other.identity.integration !== "bilibili" || other.identity.id === identity.id) continue;
            for (const id of (other.status as Partial<BilibiliAccountStatus>).followings?.feedIds ?? []) followedElsewhere.add(id);
        }
        for (const id of affected) {
            await records.feed(id, (feed) => {
                if (!feed) throw new Error("A followed feed is missing its preferences.");
                return { ...feed, status: { ...feed.status, followed: ids.has(id) || followedElsewhere.has(id) } };
            });
        }
    });
}
