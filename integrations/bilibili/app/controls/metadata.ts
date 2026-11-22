import type { LibraryWriter } from "../../../../src/data/library/updates/records.ts";
import type { AppItemRecord } from "../../../../src/data/models/item.ts";
import { fetchVideoSnapshot } from "../../api/adapters/video/fetch.ts";
import { asBilibiliVideoRecord } from "../../data/models/video-record.ts";
import { saveVideoSnapshot } from "../../data/updates/item.ts";

export async function loadMetadata(library: LibraryWriter, record: AppItemRecord): Promise<void> {
    await saveVideoSnapshot(library, await fetchVideoSnapshot(asBilibiliVideoRecord(record).identity.id));
}
