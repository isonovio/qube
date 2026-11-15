import type { Storage } from "../../../src/data/storage/access.ts";
import { writeAccountUpdates } from "../../../src/data/updates/account.ts";
import { saveFeedMetadata } from "../../../src/data/updates/feed.ts";
import { loadBilibiliAccountStatus } from "./source.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { BilibiliUp } from "../models/feed.ts";
import type { FollowingsAccess } from "../adapters/followings.ts";

export async function applyFollowedFeeds(
    storage: Storage,
    status: BilibiliAccountStatus,
    feeds: BilibiliUp[],
    fetchedAt: number,
): Promise<void> {
    await writeAccountUpdates(storage, status, async (access) => {
        const record = await access.loadAccountRecord(status);
        if (!record || record.status.revision + 1 !== status.revision)
            throw new Error(
                "Account data changed while loading. Please load followed feeds again.",
            );
        const ids = new Set(feeds.map((feed) => feed.id));
        if (
            ids.size !== feeds.length ||
            status.followedFeedIds?.length !== ids.size ||
            status.followedFeedIds.some((id) => !ids.has(id))
        ) {
            throw new Error(
                "Followed feed identities do not match account status.",
            );
        }
        for (const feed of feeds)
            await saveFeedMetadata(access, feed, fetchedAt);
        const previous = record.status as BilibiliAccountStatus;
        const affected = new Set([...(previous.followedFeedIds ?? []), ...ids]);
        const followedElsewhere = new Set<string>();
        for (const other of await access.loadAccountRecords()) {
            if (
                other.account.integration !== "bilibili" ||
                other.account.accountId === status.accountId
            )
                continue;
            for (const id of (other.status as BilibiliAccountStatus)
                .followedFeedIds ?? [])
                followedElsewhere.add(id);
        }
        for (const id of affected) {
            const preferences = await access.loadFeedPreferences(id);
            if (!preferences)
                throw new Error("A followed feed is missing its preferences.");
            await access.saveFeedPreferences({
                ...preferences,
                followed: ids.has(id) || followedElsewhere.has(id),
            });
        }
        await access.saveAccountRecord({
            account: record.account,
            status: {
                ...record.status,
                ...status,
                approvedAt: record.status.approvedAt,
            },
        });
    });
}

export function followingsAccess(storage: Storage): FollowingsAccess {
    return {
        loadAccountStatus: (session) =>
            loadBilibiliAccountStatus(storage, session.id),
        applyUpdates: (status, feeds, fetchedAt) =>
            applyFollowedFeeds(storage, status, feeds, fetchedAt),
    };
}
