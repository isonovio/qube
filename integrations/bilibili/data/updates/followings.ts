import { feedKey } from "../../../../src/data/models/feed.ts";
import type { Storage } from "../../../../src/data/library/access.ts";
import { saveFeedMetadata } from "../../../../src/data/library/updates/feed.ts";
import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { BilibiliCreator } from "../models/feed.ts";
import { upFeed } from "../models/feed.ts";
import { applyAccountUpdate } from "./account.ts";

export async function applyFollowedFeeds(storage: Storage, identity: AccountIdentity, status: BilibiliAccountStatus, feeds: BilibiliCreator[], fetchedAt: number): Promise<void> {
    await applyAccountUpdate(storage, identity, status, "Account data changed while loading. Please load followed feeds again.", async (access, record) => {
        const ids = new Set(feeds.map((feed) => feedKey(feed.identity)));
        if (ids.size !== feeds.length || status.followings.feedIds?.length !== ids.size || status.followings.feedIds.some((id) => !ids.has(id))) {
            throw new Error("Followed feed identities do not match account status.");
        }
        for (const feed of feeds) await saveFeedMetadata(access, upFeed(feed), fetchedAt);
        const previous = record.status as BilibiliAccountStatus;
        const affected = new Set([...(previous.followings?.feedIds ?? []), ...ids]);
        const followedElsewhere = new Set<string>();
        for (const other of await access.loadAccountRecords()) {
            if (other.identity.integration !== "bilibili" || other.identity.id === identity.id) continue;
            for (const id of (other.status as Partial<BilibiliAccountStatus>).followings?.feedIds ?? []) followedElsewhere.add(id);
        }
        for (const id of affected) {
            const feed = await access.loadFeed(id);
            if (!feed) throw new Error("A followed feed is missing its preferences.");
            await access.saveFeed({ ...feed, status: { ...feed.status, followed: ids.has(id) || followedElsewhere.has(id) } });
        }
    });
}
