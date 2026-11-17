import type { ItemState } from "../../data/models/item.ts";

export interface ItemActions {
    readonly pending: readonly string[];
    readonly error: string;
    updateState(id: string, state: ItemState): Promise<void>;
    updateStateMany(ids: string[], state: ItemState): Promise<void>;
}
