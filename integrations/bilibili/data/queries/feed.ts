import type { Library } from "#src/data/library/library.ts";
import type { FeedKey } from "#src/data/models/feed.ts";
import { type BilibiliFeedRecord, normalizeFeedStatus } from "#integrations/bilibili/data/models/feed.ts";

export function savedFeed(library: Library, key: FeedKey): BilibiliFeedRecord | null {
    const record = library.feed(key);
    if (!record || record.identity.integration !== "bilibili") return null;
    return { ...record, status: normalizeFeedStatus(record.status) };
}
