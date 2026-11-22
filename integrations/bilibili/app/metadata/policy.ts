import { day } from "#src/data/duration.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";
import { asBilibiliVideoRecord } from "#integrations/bilibili/data/models/video-record.ts";

export function needsMetadata(record: AppItemRecord, now: number = Date.now()): boolean {
    const { metadata: item } = asBilibiliVideoRecord(record);
    return (
        !item.thumbnailUrl || item.publishedAt === null || !item.parts.complete || item.observation.completeFetchedAt === null || now - item.observation.completeFetchedAt >= day
    );
}
