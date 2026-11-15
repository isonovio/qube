import { createFeedUserState, type Feed, type FeedUserState } from "../models/feed.ts";
import type { Storage, WriteAccess } from "../storage/access.ts";

export async function saveFeedMetadata(access: WriteAccess, feed: Feed, fetchedAt: number): Promise<void> {
    if (!feed.id) throw new Error("Invalid feed identity.");
    if (!Number.isSafeInteger(fetchedAt) || fetchedAt < 0) throw new Error("Invalid metadata timestamp.");
    const previous = await access.loadFeed(feed.id);
    if (!previous || fetchedAt > previous.fetchedAt) await access.saveFeed({ id: feed.id, data: feed, fetchedAt });
    if (!(await access.loadFeedPreferences(feed.id))) await access.saveFeedPreferences(createFeedUserState(feed));
}

export async function setFeedPreferences(storage: Storage, state: Pick<FeedUserState, "feedId"> & Partial<Omit<FeedUserState, "feedId">>): Promise<void> {
    if (state.priority !== undefined && state.priority !== null && (!Number.isSafeInteger(state.priority) || state.priority < 1 || state.priority > 7)) {
        throw new Error("Feed priority must be a positive integer from 1 to 7 or unassigned.");
    }
    await storage.write(async (access) => {
        const feed = await access.loadFeed(state.feedId);
        if (!feed) throw new Error("This feed is not saved.");
        const previous = (await access.loadFeedPreferences(state.feedId)) ?? createFeedUserState(feed.data);
        if (state.categoryId !== undefined && state.categoryId !== null && !(await access.loadCategory(state.categoryId))) {
            throw new Error("This category no longer exists.");
        }
        await access.saveFeedPreferences({
            ...previous,
            followed: state.followed ?? previous.followed,
            priority: state.priority === undefined ? previous.priority : state.priority,
            categoryId: state.categoryId === undefined ? previous.categoryId : state.categoryId,
        });
    });
}
