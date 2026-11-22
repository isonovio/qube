import { itemStates, type ItemState } from "../../models/item.ts";
import type { Storage, WriteAccess } from "../access.ts";
import type { AppItemRecord } from "../../models/item.ts";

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
