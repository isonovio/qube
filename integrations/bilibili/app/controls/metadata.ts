import type { Storage } from "../../../../src/data/library/access.ts";
import type { AppItemRecord } from "../../../../src/data/models/item.ts";
import { fetchVideoSnapshot } from "../../api/adapters/video/fetch.ts";
import { saveVideoSnapshot } from "../../data/updates/item.ts";
import { asBilibiliVideoRecord } from "../../data/models/video-record.ts";

export async function loadMetadata(storage: Storage, record: AppItemRecord): Promise<void> {
    await saveVideoSnapshot(storage, await fetchVideoSnapshot(asBilibiliVideoRecord(record).identity.id));
}
