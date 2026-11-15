import { saveItem, type ItemUpdate } from "../../../src/data/updates/item.ts";
import type { Item, ItemStatus } from "../../../src/data/models/item.ts";
import type {
    ItemRecord,
    Storage,
    WriteAccess,
} from "../../../src/data/storage/access.ts";
import { itemIntegrations, type AppItem, type AppItemStatus } from "./types.ts";
import type { VideoSnapshot } from "../models/video-refresh.ts";

export type AppItemRecord = { item: AppItem; status: AppItemStatus };
function savedItem(item: Item, status: ItemStatus): AppItemRecord {
    if (
        !("type" in item) ||
        item.type !== "bilibili_video" ||
        !("type" in status) ||
        status.type !== item.type ||
        status.itemId !== item.id
    ) {
        throw new Error(
            "Unsupported saved item or status. Its data has not been changed.",
        );
    }
    return { item: item as AppItem, status: status as AppItemStatus };
}

export async function saveVideoSnapshot(
    storage: Storage,
    snapshot: VideoSnapshot,
): Promise<AppItemRecord> {
    const result = await saveItem(storage, snapshot.id, (item, status) =>
        reconcileVideoSnapshot(item, status, snapshot),
    );
    return savedItem(result.item, result.status);
}

export function reconcileVideoSnapshot(
    previousItem: Item | null,
    previousStatus: ItemStatus | null,
    snapshot: VideoSnapshot,
): ItemUpdate {
    if ((previousItem === null) !== (previousStatus === null))
        throw new Error("Saved item and status are inconsistent.");
    const previous =
        previousItem && previousStatus
            ? savedItem(previousItem, previousStatus)
            : null;
    const integration = itemIntegrations[snapshot.type];
    const item = integration.reconcileMetadata(
        previous?.item ?? null,
        snapshot,
    );
    const incoming: AppItemStatus = {
        itemId: item.id,
        type: item.type,
        state: "unwatched",
        parts: {},
        knownPartIds: [],
    };
    const reconciled = integration.reconcileStatus(
        previous?.status ?? incoming,
        incoming,
        item,
    );
    const status =
        previous &&
        !previous.item.partsComplete &&
        previous.status.state === "watched" &&
        reconciled.state === "unwatched"
            ? { ...reconciled, state: previous.status.state }
            : reconciled;
    return {
        item,
        status,
        feeds: item.creators,
        fetchedAt: item.metadataFetchedAt,
    };
}

export async function loadSavedItems(
    storage: Storage,
    ids?: Set<string>,
): Promise<AppItemRecord[]> {
    const records = await storage.read(async (access) =>
        ids
            ? (
                  await Promise.all(
                      [...ids].map((id) => access.loadItemRecord(id)),
                  )
              ).filter((record) => record !== null)
            : access.loadItemRecords(),
    );
    return records
        .map(({ item, status }) => savedItem(item, status))
        .toSorted((a, b) => {
            const first = a.item.metadata.publishedAt;
            const second = b.item.metadata.publishedAt;
            if (first !== second)
                return first === null
                    ? 1
                    : second === null
                      ? -1
                      : second - first;
            return a.item.id.localeCompare(b.item.id);
        });
}
