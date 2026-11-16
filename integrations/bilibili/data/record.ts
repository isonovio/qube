import type { AppItemRecord as BaseItemRecord } from "../../../src/data/models/item.ts";
import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "../models/video.ts";

export type AppItemRecord = BaseItemRecord<BilibiliVideoMetadata, BilibiliVideoStatus>;

export function bilibiliRecord(record: BaseItemRecord): AppItemRecord {
    if (record.identity.integration !== "bilibili" || !Array.isArray((record.status as BilibiliVideoStatus).knownPartIds)) {
        throw new Error("Unsupported saved video or status.");
    }
    return record as AppItemRecord;
}
