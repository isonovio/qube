import type { Library } from "#src/data/library/library.ts";
import { type BilibiliFeedRecord, normalizeFeedStatus } from "#integrations/bilibili/data/models/feed.ts";

export function savedFeed(library: Library, id: string): BilibiliFeedRecord | null {
    const record = library.feed(id);
    if (!record || record.identity.integration !== "bilibili") return null;
    return { ...record, status: normalizeFeedStatus(record.status) };
}
