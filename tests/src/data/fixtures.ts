import type { AppItemRecord, ItemState } from "../../../src/data/models/item.ts";
export function itemRecord(id = "item", integration = "example") {
    const status = { state: "unwatched" as ItemState, parts: [] as { position: number | null }[] };
    return {
        identity: { integration, id },
        metadata: { url: "https://example.com", title: "Example", thumbnailUrl: null, publishedAt: null, parts: [] as { duration: number | null; position: number }[] },
        status,
    } satisfies AppItemRecord;
}
