import type { Storage } from "../../../src/data/library/access.ts";
import type { AppItemRecord } from "../../../src/data/models/item.ts";
import { fetchVideoSnapshot } from "../adapters/video/fetch.ts";
import { saveVideoSnapshot } from "../data/item.ts";
import { bilibiliRecord } from "../data/record.ts";

export async function loadMetadata(storage: Storage, record: AppItemRecord): Promise<void> {
    await saveVideoSnapshot(storage, await fetchVideoSnapshot(bilibiliRecord(record).identity.id));
}
