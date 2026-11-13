import type { Item, ItemStatus } from "../models/item.ts";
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

export async function setItemFlags(storage: Storage, itemId: string, flags: Partial<Pick<ItemStatus, "watched" | "ignored">>): Promise<ItemStatus> {
    return storage.write(async (access) => {
        const record = await access.loadItemRecord(itemId);
        if (!record) throw new Error("This item is not saved.");
        const status = { ...record.status };
        if (flags.watched !== undefined) status.watched = flags.watched;
        if (flags.ignored !== undefined) status.ignored = flags.ignored;
        await access.saveItemRecord({ ...record, status });
        return status;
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
        itemId: item.id, type: item.type, ignored: false, watched: false, parts: {}, knownPartIds: [],
    };
    const status = integration.reconcileStatus(previous?.status ?? incoming, incoming, item);
    return { item, status, feeds: item.creators, fetchedAt: item.metadataFetchedAt };
}

export async function loadSavedItems(storage: Storage): Promise<AppItemRecord[]> {
    const records = await storage.read((access) => access.loadItemRecords());
    return records.map(({ item, status }) => savedItem(item, status)).toSorted((a, b) => {
        const first = a.item.metadata.publishedAt;
        const second = b.item.metadata.publishedAt;
        if (first !== second) return first === null ? 1 : second === null ? -1 : second - first;
        return a.item.id.localeCompare(b.item.id);
    });
}

