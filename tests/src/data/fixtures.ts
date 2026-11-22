import type { LibraryWriter } from "../../../src/data/library/updates/records.ts";
import type { AppFeedRecord } from "../../../src/data/models/feed.ts";
import { itemKey, type AppItemRecord, type ItemState } from "../../../src/data/models/item.ts";
export function itemRecord(id = "item", integration = "example") {
    const status = { state: "unwatched" as ItemState, parts: [] as { position: number | null }[] };
    return {
        identity: { integration, id },
        metadata: { url: "https://example.com", title: "Example", thumbnailUrl: null, publishedAt: null, parts: [] as { duration: number | null; position: number }[] },
        status,
    } satisfies AppItemRecord;
}

export async function seedItemAndFeeds(
    library: LibraryWriter,
    fixture: AppItemRecord & {
        feeds: Pick<AppFeedRecord, "identity" | "metadata">[];
        fetchedAt: number;
    },
): Promise<void> {
    const { feeds, fetchedAt, ...item } = fixture;
    await library.update(async (records) => {
        await records.item(itemKey(item.identity), () => item);
        for (const feed of feeds) await records.feedMetadata(feed, fetchedAt);
    });
}
