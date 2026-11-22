import type { Library } from "#src/data/library/library.ts";
import type { FeedKey } from "#src/data/models/feed.ts";
import { type BilibiliFeedRecord, normalizeFeedStatus } from "#integrations/bilibili/data/models/feed.ts";
import { isBilibili } from "#integrations/bilibili/data/models/integration.ts";

export function savedFeed(library: Library, key: FeedKey): BilibiliFeedRecord | null {
    const record = library.feed(key);
    if (!record || !isBilibili(record.identity)) return null;
    return { ...record, status: normalizeFeedStatus(record.status) };
}
