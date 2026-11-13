import { createFeedUserState, type Feed, type FeedUserState } from "../models/feed.ts";
import type { Storage, WriteAccess } from "../storage/access.ts";

export async function saveFeedMetadata(access: WriteAccess, feed: Feed, fetchedAt: number): Promise<void> {
    if (!feed.id) throw new Error("Invalid feed identity.");
    if (!Number.isSafeInteger(fetchedAt) || fetchedAt < 0) throw new Error("Invalid metadata timestamp.");
    const previous = await access.loadFeed(feed.id);
    if (!previous || fetchedAt > previous.fetchedAt) await access.saveFeed({ id: feed.id, data: feed, fetchedAt });
    if (!await access.loadFeedPreferences(feed.id)) await access.saveFeedPreferences(createFeedUserState(feed));
}

export async function setFeedPreferences(storage: Storage, state: FeedUserState): Promise<void> {
    if (state.priority !== null && (!Number.isSafeInteger(state.priority) || state.priority < 1)) {
        throw new Error("Feed priority must be a positive integer or unassigned.");
    }
    await storage.write(async (access) => {
        if (!await access.loadFeed(state.feedId)) throw new Error("This feed is not saved.");
        const previous = await access.loadFeedPreferences(state.feedId);
        await access.saveFeedPreferences({ ...previous, ...state, categories: [...new Set(state.categories)] });
    });
}
