import type { LibraryWriter } from "../../../../src/data/library/updates/records.ts";
import { saveItem } from "../../../../src/data/library/updates/item.ts";
import { asBilibiliVideoRecord, type BilibiliVideoRecord } from "../models/video-record.ts";
import type { VideoSnapshot } from "../models/video-snapshot.ts";
import { reconcileVideoSnapshot } from "../reconciliation/video/snapshot.ts";

export async function saveVideoSnapshot(library: LibraryWriter, snapshot: VideoSnapshot): Promise<BilibiliVideoRecord> {
    return asBilibiliVideoRecord(await saveItem(library, snapshot.id, (metadata, status) => reconcileVideoSnapshot(metadata, status, snapshot)));
}
