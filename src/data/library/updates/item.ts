import type { AppItemRecord, ItemKey } from "#src/data/models/item.ts";
import { type ItemState, itemStates } from "#src/data/models/item.ts";

import type { LibraryWriter, RecordUpdates } from "./records.ts";

async function setItemStateInUpdate(records: RecordUpdates, key: ItemKey, state: ItemState): Promise<AppItemRecord["status"]> {
    const record = await records.item(key, (previous) => {
        if (!previous) throw new Error("This item is not saved.");
        return { ...previous, status: { ...previous.status, state } };
    });
    return record.status;
}

export async function setItemState(library: LibraryWriter, key: ItemKey, state: ItemState): Promise<AppItemRecord["status"]> {
    if (!itemStates.includes(state)) throw new Error("Invalid item state.");
    return library.update((records) => setItemStateInUpdate(records, key, state));
}

export async function setItemStates(library: LibraryWriter, keys: ItemKey[], state: ItemState): Promise<void> {
    if (!itemStates.includes(state)) throw new Error("Invalid item state.");
    await library.update(async (records) => {
        for (const key of new Set(keys)) await setItemStateInUpdate(records, key, state);
    });
}
