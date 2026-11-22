import { errorMessage } from "#src/app/services/operations/operation.svelte.ts";
import { setItemState, setItemStates } from "#src/data/library/updates/item.ts";
import type { LibraryWriter } from "#src/data/library/updates/records.ts";
import type { ItemKey, ItemState } from "#src/data/models/item.ts";

export interface ItemActions {
    readonly pending: readonly ItemKey[];
    readonly error: string;
    updateState(key: ItemKey, state: ItemState): Promise<void>;
    updateStateMany(keys: ItemKey[], state: ItemState): Promise<void>;
}

export function createItemControls(library: LibraryWriter): ItemActions {
    let pending = $state<ItemKey[]>([]);
    let error = $state("");
    async function changeItem(key: ItemKey, operation: () => Promise<unknown>): Promise<void> {
        if (pending.includes(key)) return;
        pending = [...pending, key];
        error = "";
        try {
            await operation();
        } catch (cause) {
            error = errorMessage(cause, "Could not update video.");
        } finally {
            pending = pending.filter((pendingKey) => pendingKey !== key);
        }
    }

    async function updateState(key: ItemKey, state: ItemState): Promise<void> {
        await changeItem(key, async () => setItemState(library, key, state));
    }

    async function updateStateMany(keys: ItemKey[], state: ItemState): Promise<void> {
        if (pending.length) throw new Error("Wait for the current item update to finish.");
        pending = [...keys];
        const changed = new Set(keys);
        error = "";
        try {
            await setItemStates(library, keys, state);
        } catch (cause) {
            error = errorMessage(cause, "Could not update selected videos.");
            throw cause;
        } finally {
            pending = pending.filter((key) => !changed.has(key));
        }
    }

    return {
        updateState,
        updateStateMany,
        get pending() {
            return pending;
        },
        get error() {
            return error;
        },
    };
}
