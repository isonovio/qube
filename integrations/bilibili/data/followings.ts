import type { AccountIdentity } from "../../../src/data/models/account.ts";
import { accountStatus } from "../models/account.ts";
import { upFeed } from "../models/feed.ts";
import type { Storage } from "../../../src/data/library/access.ts";
import { writeAccountUpdates } from "../../../src/data/library/updates/account.ts";
import { saveFeedMetadata } from "../../../src/data/library/updates/feed.ts";
import { loadBilibiliAccountStatus } from "./source.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { BilibiliUp } from "../models/feed.ts";
import type { FollowingsAccess } from "../adapters/followings.ts";

export async function applyFollowedFeeds(storage: Storage, identity: AccountIdentity, status: BilibiliAccountStatus, feeds: BilibiliUp[], fetchedAt: number): Promise<void> {
    if (identity.integration !== "bilibili") throw new Error("Unsupported account integration.");
    await writeAccountUpdates(storage, identity, async (access) => {
        const record = await access.loadAccountRecord(identity);
        if (!record || accountStatus(record.status).revision + 1 !== status.revision) throw new Error("Account data changed while loading. Please load followed feeds again.");
        const ids = new Set(feeds.map((feed) => feed.id));
        if (ids.size !== feeds.length || status.followedFeedIds?.length !== ids.size || status.followedFeedIds.some((id) => !ids.has(id))) {
            throw new Error("Followed feed identities do not match account status.");
        }
        for (const feed of feeds) await saveFeedMetadata(access, upFeed(feed), fetchedAt);
        const previous = record.status as BilibiliAccountStatus;
        const affected = new Set([...(previous.followedFeedIds ?? []), ...ids]);
        const followedElsewhere = new Set<string>();
        for (const other of await access.loadAccountRecords()) {
            if (other.identity.integration !== "bilibili" || other.identity.id === identity.id) continue;
            for (const id of (other.status as BilibiliAccountStatus).followedFeedIds ?? []) followedElsewhere.add(id);
        }
        for (const id of affected) {
            const feed = await access.loadFeed(id);
            if (!feed) throw new Error("A followed feed is missing its preferences.");
            await access.saveFeed({ ...feed, status: { ...feed.status, followed: ids.has(id) || followedElsewhere.has(id) } });
        }
        await access.saveAccountRecord({
            ...record,
            status: {
                ...record.status,
                ...status,
            },
        });
    });
}

export function followingsAccess(storage: Storage): FollowingsAccess {
    return {
        loadAccountStatus: (session) => loadBilibiliAccountStatus(storage, session.id),
        applyUpdates: (identity, status, feeds, fetchedAt) => applyFollowedFeeds(storage, identity, status, feeds, fetchedAt),
    };
}
