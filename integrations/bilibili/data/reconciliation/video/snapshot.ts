import { type AppItemRecord, itemKey } from "#src/data/models/item.ts";
import { type BilibiliVideoStatus, videoIdentity, videoKey } from "#integrations/bilibili/data/models/video.ts";
import { asBilibiliVideoRecord, type BilibiliVideoRecord } from "#integrations/bilibili/data/models/video-record.ts";
import type { VideoSnapshot } from "#integrations/bilibili/data/models/video-snapshot.ts";

import { reconcileVideoMetadata } from "./metadata.ts";
import { reconcileVideoStatus } from "./status.ts";

export function reconcileVideoSnapshot(stored: AppItemRecord | null, snapshot: VideoSnapshot): BilibiliVideoRecord {
    if (stored && itemKey(stored.identity) !== videoKey(snapshot.bvid)) throw new Error("Saved video identity does not match the snapshot.");
    const identity = videoIdentity(snapshot.bvid);
    const previous = stored ? asBilibiliVideoRecord(stored) : null;
    const metadata = reconcileVideoMetadata(previous?.metadata ?? null, snapshot);
    const initial: BilibiliVideoStatus = { state: "unwatched", playback: { parts: {}, unattributed: null }, knownPartIds: [] };
    const reconciled = reconcileVideoStatus(previous?.status ?? initial, { parts: {}, unattributed: null }, metadata);
    const status =
        previous && !previous.metadata.parts.complete && previous.status.state === "watched" && reconciled.state === "unwatched"
            ? { ...reconciled, state: previous.status.state }
            : reconciled;
    return { ...previous, identity, metadata, status };
}
