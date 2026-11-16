import { createFeedStatus, feedKey, type AppFeedRecord, type FeedStatus } from "../../models/feed.ts";
import type { Storage, WriteAccess } from "../access.ts";

export async function saveFeedMetadata(access: WriteAccess, feed: Pick<AppFeedRecord, "identity" | "metadata">, fetchedAt: number): Promise<void> {
    if (!feed.identity.integration || !feed.identity.id) throw new Error("Invalid feed identity.");
    if (!Number.isSafeInteger(fetchedAt) || fetchedAt < 0) throw new Error("Invalid metadata timestamp.");
    const previous = await access.loadFeed(feedKey(feed.identity));
    if (!previous || fetchedAt > (previous.status.metadataFetchedAt ?? -1)) {
        await access.saveFeed({ identity: feed.identity, metadata: feed.metadata, status: { ...(previous?.status ?? createFeedStatus()), metadataFetchedAt: fetchedAt } });
    }
}

export async function setFeedPreferences(storage: Storage, state: { feedId: string } & Partial<Pick<FeedStatus, "followed" | "priority" | "categoryId">>): Promise<void> {
    if (state.priority !== undefined && state.priority !== null && (!Number.isSafeInteger(state.priority) || state.priority < 1 || state.priority > 7)) {
        throw new Error("Feed priority must be a positive integer from 1 to 7 or unassigned.");
    }
    await storage.write(async (access) => {
        const feed = await access.loadFeed(state.feedId);
        if (!feed) throw new Error("This feed is not saved.");
        if (state.categoryId !== undefined && state.categoryId !== null && !(await access.loadCategory(state.categoryId))) {
            throw new Error("This category no longer exists.");
        }
        const previous = feed.status;
        await access.saveFeed({
            ...feed,
            status: {
                ...previous,
                followed: state.followed ?? previous.followed,
                priority: state.priority === undefined ? previous.priority : state.priority,
                categoryId: state.categoryId === undefined ? previous.categoryId : state.categoryId,
            },
        });
    });
}
