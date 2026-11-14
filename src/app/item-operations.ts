import { itemStates, type ItemState, type Item, type ItemStatus } from "../models/item.ts";
import type { Feed } from "../models/feed.ts";
import type { ItemRecord, Storage, WriteAccess } from "../storage/access.ts";
import { saveFeedMetadata } from "./feed-operations.ts";
import { itemIntegrations, type AppItem, type AppItemStatus } from "./integrations.ts";
import type { VideoSnapshot } from "../../integrations/bilibili/models/video-refresh.ts";

export type AppItemRecord = { item: AppItem; status: AppItemStatus };
export type ItemUpdate = ItemRecord & { feeds: Feed[]; fetchedAt: number };

export async function saveItem(
    storage: Storage,
    itemId: string,
    reconcile: (item: Item | null, status: ItemStatus | null) => ItemUpdate,
): Promise<ItemRecord> {
    return storage.write((access) => saveItemWithAccess(access, itemId, reconcile));
}

export async function saveItemWithAccess(
    access: WriteAccess,
    itemId: string,
    reconcile: (item: Item | null, status: ItemStatus | null) => ItemUpdate,
): Promise<ItemRecord> {
    const previous = await access.loadItemRecord(itemId);
    const update = reconcile(previous?.item ?? null, previous?.status ?? null);
    if (update.item.id !== itemId || update.status.itemId !== itemId) throw new Error("Item and status identities must match.");
    if (!Number.isSafeInteger(update.fetchedAt) || update.fetchedAt < 0) throw new Error("Invalid metadata timestamp.");
    const record = { item: update.item, status: update.status };
    await access.saveItemRecord(record);
    for (const feed of new Map(update.feeds.map((feed) => [feed.id, feed])).values()) {
        await saveFeedMetadata(access, feed, update.fetchedAt);
    }
    await access.replaceItemFeeds(itemId, update.feeds.map((feed) => feed.id));
    return record;
}

async function setItemStateWithAccess(access: WriteAccess, itemId: string, state: ItemState): Promise<ItemStatus> {
    const record = await access.loadItemRecord(itemId);
    if (!record) throw new Error("This item is not saved.");
    const status = { ...record.status, state };
    await access.saveItemRecord({ ...record, status });
    return status;
}

export async function setItemState(storage: Storage, itemId: string, state: ItemState): Promise<ItemStatus> {
    if (!itemStates.includes(state)) throw new Error("Invalid item state.");
    return storage.write((access) => setItemStateWithAccess(access, itemId, state));
}

export async function setItemStates(storage: Storage, itemIds: string[], state: ItemState): Promise<void> {
    if (!itemStates.includes(state)) throw new Error("Invalid item state.");
    await storage.write(async (access) => {
        for (const itemId of new Set(itemIds)) await setItemStateWithAccess(access, itemId, state);
    });
}

function savedItem(item: Item, status: ItemStatus): AppItemRecord {
    if (!("type" in item) || item.type !== "bilibili_video"
        || !("type" in status) || status.type !== item.type || status.itemId !== item.id) {
        throw new Error("Unsupported saved item or status. Its data has not been changed.");
    }
    return { item: item as AppItem, status: status as AppItemStatus };
}

export async function saveVideoSnapshot(storage: Storage, snapshot: VideoSnapshot): Promise<AppItemRecord> {
    const result = await saveItem(storage, snapshot.id, (item, status) => reconcileVideoSnapshot(item, status, snapshot));
    return savedItem(result.item, result.status);
}

export function reconcileVideoSnapshot(previousItem: Item | null, previousStatus: ItemStatus | null, snapshot: VideoSnapshot): ItemUpdate {
    if ((previousItem === null) !== (previousStatus === null)) throw new Error("Saved item and status are inconsistent.");
    const previous = previousItem && previousStatus ? savedItem(previousItem, previousStatus) : null;
    const integration = itemIntegrations[snapshot.type];
    const item = integration.reconcileMetadata(previous?.item ?? null, snapshot);
    const incoming: AppItemStatus = {
        itemId: item.id, type: item.type, state: "unwatched", parts: {}, knownPartIds: [],
    };
    const reconciled = integration.reconcileStatus(previous?.status ?? incoming, incoming, item);
    const status = previous && !previous.item.partsComplete && previous.status.state === "watched" && reconciled.state === "unwatched"
        ? { ...reconciled, state: previous.status.state } : reconciled;
    return { item, status, feeds: item.creators, fetchedAt: item.metadataFetchedAt };
}

export async function loadSavedItems(storage: Storage, ids?: Set<string>): Promise<AppItemRecord[]> {
    const records = await storage.read(async (access) => ids
        ? (await Promise.all([...ids].map((id) => access.loadItemRecord(id)))).filter((record) => record !== null)
        : access.loadItemRecords());
    return records.map(({ item, status }) => savedItem(item, status)).toSorted((a, b) => {
        const first = a.item.metadata.publishedAt;
        const second = b.item.metadata.publishedAt;
        if (first !== second) return first === null ? 1 : second === null ? -1 : second - first;
        return a.item.id.localeCompare(b.item.id);
    });
}

