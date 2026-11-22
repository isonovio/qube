import type { ItemKey, ItemState } from "#src/data/models/item.ts";

export interface ItemActions {
    readonly pending: readonly ItemKey[];
    readonly error: string;
    updateState(key: ItemKey, state: ItemState): Promise<void>;
    updateStateMany(keys: ItemKey[], state: ItemState): Promise<void>;
}
