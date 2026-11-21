import type { ItemStatus } from "../../../../../src/data/models/item.ts";
import { upFeed } from "../../models/feed.ts";
import type { VideoRecordUpdate } from "../../models/video-record-update.ts";
import { asBilibiliVideoRecord } from "../../models/video-record.ts";
import type { VideoSnapshot } from "../../models/video-snapshot.ts";
import { videoIdentity, type BilibiliVideoStatus } from "../../models/video.ts";
import { reconcileVideoMetadata } from "./metadata.ts";
import { reconcileVideoStatus } from "./status.ts";

export function reconcileVideoSnapshot(previousItem: unknown, previousStatus: Pick<ItemStatus, "state"> | null, snapshot: VideoSnapshot): VideoRecordUpdate {
    if ((previousItem === null) !== (previousStatus === null)) throw new Error("Saved item and status are inconsistent.");
    const identity = videoIdentity(snapshot.bvid);
    const previous = previousItem && previousStatus ? asBilibiliVideoRecord({ identity, metadata: previousItem, status: previousStatus }) : null;
    const metadata = reconcileVideoMetadata(previous?.metadata ?? null, snapshot);
    const incoming: BilibiliVideoStatus = { state: "unwatched", playback: { parts: {}, unattributed: null }, knownPartIds: [] };
    const reconciled = reconcileVideoStatus(previous?.status ?? incoming, incoming, metadata);
    const status =
        previous && !previous.metadata.parts.complete && previous.status.state === "watched" && reconciled.state === "unwatched"
            ? { ...reconciled, state: previous.status.state }
            : reconciled;
    return { identity, metadata, status, feeds: metadata.creators.map(upFeed), fetchedAt: metadata.observation.fetchedAt };
}
