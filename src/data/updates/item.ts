import {
    itemStates,
    type Item,
    type ItemStatus,
    type ItemState,
} from "../models/item.ts";
import type { Feed } from "../models/feed.ts";
import type { ItemRecord, Storage, WriteAccess } from "../storage/access.ts";
import { saveFeedMetadata } from "./feed.ts";

export type ItemUpdate = ItemRecord & { feeds: Feed[]; fetchedAt: number };

export async function saveItem(
    storage: Storage,
    itemId: string,
    reconcile: (item: Item | null, status: ItemStatus | null) => ItemUpdate,
): Promise<ItemRecord> {
    return storage.write((access) =>
        saveItemWithAccess(access, itemId, reconcile),
    );
}

export async function saveItemWithAccess(
    access: WriteAccess,
    itemId: string,
    reconcile: (item: Item | null, status: ItemStatus | null) => ItemUpdate,
): Promise<ItemRecord> {
    const previous = await access.loadItemRecord(itemId);
    const update = reconcile(previous?.item ?? null, previous?.status ?? null);
    if (update.item.id !== itemId || update.status.itemId !== itemId)
        throw new Error("Item and status identities must match.");
    if (!Number.isSafeInteger(update.fetchedAt) || update.fetchedAt < 0)
        throw new Error("Invalid metadata timestamp.");
    const record = { item: update.item, status: update.status };
    await access.saveItemRecord(record);
    for (const feed of new Map(
        update.feeds.map((feed) => [feed.id, feed]),
    ).values()) {
        await saveFeedMetadata(access, feed, update.fetchedAt);
    }
    await access.replaceItemFeeds(
        itemId,
        update.feeds.map((feed) => feed.id),
    );
    return record;
}

async function setItemStateWithAccess(
    access: WriteAccess,
    itemId: string,
    state: ItemState,
): Promise<ItemStatus> {
    const record = await access.loadItemRecord(itemId);
    if (!record) throw new Error("This item is not saved.");
    const status = { ...record.status, state };
    await access.saveItemRecord({ ...record, status });
    return status;
}

export async function setItemState(
    storage: Storage,
    itemId: string,
    state: ItemState,
): Promise<ItemStatus> {
    if (!itemStates.includes(state)) throw new Error("Invalid item state.");
    return storage.write((access) =>
        setItemStateWithAccess(access, itemId, state),
    );
}

export async function setItemStates(
    storage: Storage,
    itemIds: string[],
    state: ItemState,
): Promise<void> {
    if (!itemStates.includes(state)) throw new Error("Invalid item state.");
    await storage.write(async (access) => {
        for (const itemId of new Set(itemIds))
            await setItemStateWithAccess(access, itemId, state);
    });
}
