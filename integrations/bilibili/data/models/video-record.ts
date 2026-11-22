import type { AppItemRecord as BaseItemRecord } from "#src/data/models/item.ts";

import { isBilibili } from "./integration.ts";
import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "./video.ts";

export type BilibiliVideoRecord = BaseItemRecord<BilibiliVideoMetadata, BilibiliVideoStatus>;

export function asBilibiliVideoRecord(record: BaseItemRecord): BilibiliVideoRecord {
    if (!isBilibili(record.identity) || !Array.isArray((record.status as BilibiliVideoStatus).knownPartIds) || !(record.status as BilibiliVideoStatus).playback) {
        throw new Error("Unsupported saved video or status.");
    }
    return record as BilibiliVideoRecord;
}
