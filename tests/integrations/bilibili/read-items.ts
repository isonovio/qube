import { bilibiliRecord, type AppItemRecord } from "../../../integrations/bilibili/data/record.ts";
import type { Storage } from "../../../src/data/library/access.ts";

export async function readItems(storage: Storage): Promise<AppItemRecord[]> {
    return (await storage.read((access) => access.loadItemRecords())).map(bilibiliRecord);
}
