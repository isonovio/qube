import { asBilibiliVideoRecord, type BilibiliVideoRecord } from "../../../integrations/bilibili/data/models/video-record.ts";
import type { Storage } from "../../../src/data/library/access.ts";

export async function readItems(storage: Storage): Promise<BilibiliVideoRecord[]> {
    return (await storage.read((access) => access.loadItemRecords())).map(asBilibiliVideoRecord);
}
