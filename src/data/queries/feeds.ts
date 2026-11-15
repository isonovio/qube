import type { Feed, FeedMetadata, FeedUserState } from "../models/feed.ts";
import type { Storage } from "../storage/access.ts";
type AppFeed = Feed & { type: string; metadata: FeedMetadata };

export type AppFeedRecord = { feed: AppFeed; preferences: FeedUserState };

export async function loadSavedFeeds(
    storage: Storage,
): Promise<AppFeedRecord[]> {
    return storage.read(async (access) => {
        const records = await Promise.all(
            (await access.loadFeeds()).map(
                async ({ data }): Promise<AppFeedRecord> => {
                    if (
                        !("type" in data) ||
                        typeof data.type !== "string" ||
                        !("metadata" in data)
                    )
                        throw new Error("Unsupported saved feed.");
                    const preferences = await access.loadFeedPreferences(
                        data.id,
                    );
                    if (!preferences)
                        throw new Error(
                            "A saved feed is missing its preferences.",
                        );
                    return { feed: data as AppFeed, preferences };
                },
            ),
        );
        return records.toSorted(
            (a, b) =>
                a.feed.metadata.name.localeCompare(b.feed.metadata.name) ||
                a.feed.id.localeCompare(b.feed.id),
        );
    });
}
