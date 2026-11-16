import { upFeed } from "../models/feed.ts";
import { saveItem, type ItemUpdate } from "../../../src/data/updates/item.ts";
import type { ItemStatus } from "../../../src/data/models/item.ts";
import type { Storage } from "../../../src/data/storage/access.ts";
import { bilibiliRecord, type AppItemRecord } from "./provider.ts";
import { bilibiliVideoIntegration } from "../index.ts";
import { videoIdentity } from "../models/video.ts";
import type { BilibiliVideoStatus } from "../models/video.ts";
import type { VideoSnapshot } from "../models/video-refresh.ts";
export type { AppItemRecord } from "./provider.ts";

export async function saveVideoSnapshot(storage: Storage, snapshot: VideoSnapshot): Promise<AppItemRecord> {
    return bilibiliRecord(await saveItem(storage, snapshot.id, (metadata, status) => reconcileVideoSnapshot(metadata, status, snapshot)));
}

export function reconcileVideoSnapshot(previousItem: unknown, previousStatus: Pick<ItemStatus, "state"> | null, snapshot: VideoSnapshot): ItemUpdate {
    if ((previousItem === null) !== (previousStatus === null)) throw new Error("Saved item and status are inconsistent.");
    const identity = videoIdentity(snapshot.bvid);
    const previous = previousItem && previousStatus ? bilibiliRecord({ identity, metadata: previousItem, status: previousStatus }) : null;
    const metadata = bilibiliVideoIntegration.reconcileMetadata(previous?.metadata ?? null, snapshot);
    const incoming: BilibiliVideoStatus = { state: "unwatched", parts: {}, knownPartIds: [] };
    const reconciled = bilibiliVideoIntegration.reconcileStatus(previous?.status ?? incoming, incoming, metadata);
    const status =
        previous && !previous.metadata.partsComplete && previous.status.state === "watched" && reconciled.state === "unwatched"
            ? { ...reconciled, state: previous.status.state }
            : reconciled;
    return { identity, metadata, status, feeds: metadata.creators.map(upFeed), fetchedAt: metadata.metadataFetchedAt };
}

export async function loadSavedItems(storage: Storage, ids?: Set<string>): Promise<AppItemRecord[]> {
    const records = await storage.read(async (access) =>
        ids ? (await Promise.all([...ids].map((id) => access.loadItemRecord(id)))).filter((record) => record !== null) : access.loadItemRecords(),
    );
    return records.map(bilibiliRecord).toSorted((a, b) => {
        const first = a.metadata.publishedAt;
        const second = b.metadata.publishedAt;
        return first !== second ? (first === null ? 1 : second === null ? -1 : second - first) : a.identity.id.localeCompare(b.identity.id);
    });
}
