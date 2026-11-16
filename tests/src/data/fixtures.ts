import type { AppItemRecord } from "../../../src/data/models/item.ts";
export function itemRecord(id = "item", integration = "example"): AppItemRecord {
    return {
        identity: { integration, id },
        metadata: { url: "https://example.com", title: "Example", thumbnailUrl: null, publishedAt: null, parts: [] },
        status: { state: "unwatched", parts: [] },
    };
}
