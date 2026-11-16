import type { ItemRecord } from "../../../src/data/storage/access.ts";
import type { AppItemRecord as RecordOf } from "../../../src/data/models/item.ts";
import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "../models/video.ts";

export type AppItemRecord = RecordOf<BilibiliVideoMetadata, BilibiliVideoStatus>;

export function bilibiliRecord(record: ItemRecord): AppItemRecord {
    if (record.identity.integration !== "bilibili" || !Array.isArray((record.status as BilibiliVideoStatus).knownPartIds)) {
        throw new Error("Unsupported saved video or status.");
    }
    return record as AppItemRecord;
}
