import type { ItemActions } from "../../contracts/item-actions.ts";
import type { ItemState } from "../../../data/models/item.ts";
import { setItemState, setItemStates } from "../../../data/library/updates/item.ts";
import { libraryStorage } from "../../services/storage/connection.ts";

export function createItemControls(): ItemActions {
    let pending = $state<string[]>([]);
    let error = $state("");
    async function changeItem(id: string, operation: () => Promise<unknown>): Promise<void> {
        if (pending.includes(id)) return;
        pending = [...pending, id];
        error = "";
        try {
            await operation();
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not update video.";
        } finally {
            pending = pending.filter((itemId) => itemId !== id);
        }
    }

    async function updateState(id: string, state: ItemState): Promise<void> {
        await changeItem(id, async () => setItemState(await libraryStorage(), id, state));
    }

    async function updateStateMany(ids: string[], state: ItemState): Promise<void> {
        if (pending.length) throw new Error("Wait for the current item update to finish.");
        pending = [...ids];
        const changedIds = new Set(ids);
        error = "";
        try {
            await setItemStates(await libraryStorage(), ids, state);
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not update selected videos.";
            throw cause;
        } finally {
            pending = pending.filter((id) => !changedIds.has(id));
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
