import { videoKey } from "../models/video.ts";
import { feedKey } from "../../../../src/data/models/feed.ts";
import type { LibraryWriter, RecordUpdates } from "../../../../src/data/library/updates/records.ts";
import type { BilibiliVideoRecord } from "../models/video-record.ts";
import type { VideoSnapshot } from "../models/video-snapshot.ts";
import { reconcileVideoSnapshot } from "../reconciliation/video/snapshot.ts";

export function saveVideoSnapshot(library: LibraryWriter, snapshot: VideoSnapshot): Promise<BilibiliVideoRecord> {
    return library.update((records) => writeVideoSnapshot(records, snapshot));
}

export async function writeVideoSnapshot(records: RecordUpdates, snapshot: VideoSnapshot): Promise<BilibiliVideoRecord> {
    const record = await records.item(videoKey(snapshot.bvid), (previous) => reconcileVideoSnapshot(previous, snapshot));
    const creators = new Map(record.metadata.creators.map((creator) => [feedKey(creator.identity), creator]));
    for (const creator of creators.values()) await records.feedMetadata(creator, record.metadata.observation.fetchedAt);
    return record;
}
