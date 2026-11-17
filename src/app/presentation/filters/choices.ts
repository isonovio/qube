import type { ItemState } from "../../../data/models/item.ts";

export const priorities = [1, 2, 3, 4, 5, 6, 7, null] as const;
export type StatusChoice = "all" | ItemState;
