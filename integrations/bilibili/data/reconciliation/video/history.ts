import type { AppItemRecord } from "#src/data/models/item.ts";
import type { HistoryVideoUpdate } from "#integrations/bilibili/data/models/history-video-update.ts";
import { videoIdentity } from "#integrations/bilibili/data/models/video.ts";
import { asBilibiliVideoRecord, type BilibiliVideoRecord } from "#integrations/bilibili/data/models/video-record.ts";

import { reconcileVideoMetadata } from "./metadata.ts";
import { reconcileVideoStatus } from "./status.ts";

export function reconcileHistoryVideo(previous: AppItemRecord | null, update: HistoryVideoUpdate): BilibiliVideoRecord {
    const incoming = reconcileVideoMetadata(null, update.snapshot);
    const stored = previous ? asBilibiliVideoRecord(previous) : null;
    const metadata = stored ? { ...stored.metadata, thumbnailUrl: stored.metadata.thumbnailUrl ?? incoming.thumbnailUrl } : incoming;
    const status = stored?.status ?? { state: "unwatched", playback: { parts: {}, unattributed: null }, knownPartIds: [] };
    return {
        identity: videoIdentity(update.snapshot.bvid),
        metadata,
        status: reconcileVideoStatus(status, update.playback, metadata),
    };
}
