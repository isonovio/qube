import type { Storage } from "../../../src/data/library/access.ts";
import { saveItem, type ItemUpdate } from "../../../src/data/library/updates/item.ts";
import type { ItemStatus } from "../../../src/data/models/item.ts";
import { upFeed } from "../models/feed.ts";
import type { VideoSnapshot } from "../models/video-snapshot.ts";
import type { BilibiliVideoStatus } from "../models/video.ts";
import { videoIdentity } from "../models/video.ts";
import { reconcileMetadata } from "../reconciliation/metadata.ts";
import { reconcileStatus } from "../reconciliation/status.ts";
import { bilibiliRecord, type AppItemRecord } from "./record.ts";
export type { AppItemRecord } from "./record.ts";

export async function saveVideoSnapshot(storage: Storage, snapshot: VideoSnapshot): Promise<AppItemRecord> {
    return bilibiliRecord(await saveItem(storage, snapshot.id, (metadata, status) => reconcileVideoSnapshot(metadata, status, snapshot)));
}

export function reconcileVideoSnapshot(previousItem: unknown, previousStatus: Pick<ItemStatus, "state"> | null, snapshot: VideoSnapshot): ItemUpdate {
    if ((previousItem === null) !== (previousStatus === null)) throw new Error("Saved item and status are inconsistent.");
    const identity = videoIdentity(snapshot.bvid);
    const previous = previousItem && previousStatus ? bilibiliRecord({ identity, metadata: previousItem, status: previousStatus }) : null;
    const metadata = reconcileMetadata(previous?.metadata ?? null, snapshot);
    const incoming: BilibiliVideoStatus = { state: "unwatched", parts: {}, knownPartIds: [] };
    const reconciled = reconcileStatus(previous?.status ?? incoming, incoming, metadata);
    const status =
        previous && !previous.metadata.partsComplete && previous.status.state === "watched" && reconciled.state === "unwatched"
            ? { ...reconciled, state: previous.status.state }
            : reconciled;
    return { identity, metadata, status, feeds: metadata.creators.map(upFeed), fetchedAt: metadata.metadataFetchedAt };
}
