import type { AppItemRecord } from "../../../../../src/data/models/item.ts";
import type { HistoryVideoUpdate } from "../../models/history-video-update.ts";
import { asBilibiliVideoRecord, type BilibiliVideoRecord } from "../../models/video-record.ts";
import { videoIdentity } from "../../models/video.ts";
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
