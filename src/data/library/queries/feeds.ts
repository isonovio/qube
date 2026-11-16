import { feedKey, type AppFeedRecord } from "../../models/feed.ts";
import type { Storage } from "../../storage/access.ts";
export type { AppFeedRecord } from "../../models/feed.ts";
export async function loadSavedFeeds(storage: Storage): Promise<AppFeedRecord[]> {
    return storage.read(async (access) =>
        (await access.loadFeeds()).toSorted((a, b) => a.metadata.name.localeCompare(b.metadata.name) || feedKey(a.identity).localeCompare(feedKey(b.identity))),
    );
}
