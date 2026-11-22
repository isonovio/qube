import type { AppItemRecord } from "#src/data/models/item.ts";
import { type ItemState, itemStates } from "#src/data/models/item.ts";

import type { LibraryWriter, RecordUpdates } from "./records.ts";

async function setItemStateInUpdate(records: RecordUpdates, itemId: string, state: ItemState): Promise<AppItemRecord["status"]> {
    const record = await records.item(itemId, (previous) => {
        if (!previous) throw new Error("This item is not saved.");
        return { ...previous, status: { ...previous.status, state } };
    });
    return record.status;
}

export async function setItemState(library: LibraryWriter, itemId: string, state: ItemState): Promise<AppItemRecord["status"]> {
    if (!itemStates.includes(state)) throw new Error("Invalid item state.");
    return library.update((records) => setItemStateInUpdate(records, itemId, state));
}

export async function setItemStates(library: LibraryWriter, itemIds: string[], state: ItemState): Promise<void> {
    if (!itemStates.includes(state)) throw new Error("Invalid item state.");
    await library.update(async (records) => {
        for (const itemId of new Set(itemIds)) await setItemStateInUpdate(records, itemId, state);
    });
}
