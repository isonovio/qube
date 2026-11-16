import type { ItemRecord } from "../../../src/data/storage/access.ts";
import { bilibiliRecord } from "./provider.ts";

export function needsMetadata(record: ItemRecord, now: number = Date.now()): boolean {
    const { metadata: item } = bilibiliRecord(record);
    return !item.thumbnailUrl || item.publishedAt === null || !item.partsComplete || item.fullMetadataFetchedAt === undefined || now - item.fullMetadataFetchedAt >= 24 * 3600000;
}
