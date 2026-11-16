import { itemKey } from "../../models/item.ts";
import { itemStates, type ItemState } from "../../models/item.ts";
import { feedKey, type AppFeedRecord } from "../../models/feed.ts";
import type { Storage, WriteAccess } from "../access.ts";
import type { AppItemRecord } from "../../models/item.ts";
import { saveFeedMetadata } from "./feed.ts";

export type ItemUpdate = AppItemRecord & { feeds: Pick<AppFeedRecord, "identity" | "metadata">[]; fetchedAt: number };

export async function saveItem(storage: Storage, itemId: string, reconcile: (item: unknown, status: AppItemRecord["status"] | null) => ItemUpdate): Promise<AppItemRecord> {
    return storage.write((access) => saveItemWithAccess(access, itemId, reconcile));
}

export async function saveItemWithAccess(
    access: WriteAccess,
    itemId: string,
    reconcile: (item: unknown, status: AppItemRecord["status"] | null) => ItemUpdate,
): Promise<AppItemRecord> {
    const previous = await access.loadItemRecord(itemId);
    const update = reconcile(previous?.metadata ?? null, previous?.status ?? null);
    if (itemKey(update.identity) !== itemId) throw new Error("Reconciled item identity must match the requested item.");
    if (!Number.isSafeInteger(update.fetchedAt) || update.fetchedAt < 0) throw new Error("Invalid metadata timestamp.");
    const record = { identity: update.identity, metadata: update.metadata, status: update.status };
    await access.saveItemRecord(record);
    for (const feed of new Map(update.feeds.map((feed) => [feedKey(feed.identity), feed])).values()) {
        await saveFeedMetadata(access, feed, update.fetchedAt);
    }
    await access.replaceItemFeeds(
        itemId,
        update.feeds.map((feed) => feedKey(feed.identity)),
    );
    return record;
}

async function setItemStateWithAccess(access: WriteAccess, itemId: string, state: ItemState): Promise<AppItemRecord["status"]> {
    const record = await access.loadItemRecord(itemId);
    if (!record) throw new Error("This item is not saved.");
    const status = { ...record.status, state };
    await access.saveItemRecord({ ...record, status });
    return status;
}

export async function setItemState(storage: Storage, itemId: string, state: ItemState): Promise<AppItemRecord["status"]> {
    if (!itemStates.includes(state)) throw new Error("Invalid item state.");
    return storage.write((access) => setItemStateWithAccess(access, itemId, state));
}

export async function setItemStates(storage: Storage, itemIds: string[], state: ItemState): Promise<void> {
    if (!itemStates.includes(state)) throw new Error("Invalid item state.");
    await storage.write(async (access) => {
        for (const itemId of new Set(itemIds)) await setItemStateWithAccess(access, itemId, state);
    });
}
