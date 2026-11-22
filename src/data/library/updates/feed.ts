import type { WriteAccess } from "#src/data/library/access.ts";
import { type AppFeedRecord, createFeedStatus, type FeedKey, feedKey, feedPriorities, type FeedStatus, isFeedPriority } from "#src/data/models/feed.ts";

import type { LibraryWriter } from "./records.ts";

export async function saveFeedMetadata(access: WriteAccess, feed: Pick<AppFeedRecord, "identity" | "metadata">, fetchedAt: number): Promise<void> {
    if (!feed.identity.integration || !feed.identity.id) throw new Error("Invalid feed identity.");
    if (!Number.isSafeInteger(fetchedAt) || fetchedAt < 0) throw new Error("Invalid metadata timestamp.");
    const previous = await access.loadFeed(feedKey(feed.identity));
    if (!previous || fetchedAt > (previous.status.metadataFetchedAt ?? -1)) {
        await access.saveFeed({ identity: feed.identity, metadata: feed.metadata, status: { ...(previous?.status ?? createFeedStatus()), metadataFetchedAt: fetchedAt } });
    }
}

export async function setFeedPreferences(library: LibraryWriter, state: { key: FeedKey } & Partial<Pick<FeedStatus, "followed" | "priority" | "categoryId">>): Promise<void> {
    if (state.priority !== undefined && state.priority !== null && !isFeedPriority(state.priority)) {
        throw new Error(`Feed priority must be a positive integer from ${feedPriorities[0]} to ${feedPriorities.at(-1)} or unassigned.`);
    }
    await library.update(async (records) => {
        await records.feed(state.key, async (feed) => {
            if (!feed) throw new Error("This feed is not saved.");
            if (state.categoryId !== undefined && state.categoryId !== null && !(await records.categories()).some((category) => category.id === state.categoryId)) {
                throw new Error("This category no longer exists.");
            }
            const previous = feed.status;
            return {
                ...feed,
                status: {
                    ...previous,
                    followed: state.followed ?? previous.followed,
                    priority: state.priority === undefined ? previous.priority : state.priority,
                    categoryId: state.categoryId === undefined ? previous.categoryId : state.categoryId,
                },
            };
        });
    });
}
