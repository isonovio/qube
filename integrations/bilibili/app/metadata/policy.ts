import type { AppItemRecord } from "../../../../src/data/models/item.ts";
import { asBilibiliVideoRecord } from "../../data/models/video-record.ts";

export function needsMetadata(record: AppItemRecord, now: number = Date.now()): boolean {
    const { metadata: item } = asBilibiliVideoRecord(record);
    return !item.thumbnailUrl || item.publishedAt === null || !item.partsComplete || item.fullMetadataFetchedAt === undefined || now - item.fullMetadataFetchedAt >= 24 * 3600000;
}
