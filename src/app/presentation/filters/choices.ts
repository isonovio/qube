import { feedPriorities } from "#src/data/models/feed.ts";
import type { ItemState } from "#src/data/models/item.ts";

export const priorities = [...feedPriorities, null] as const;
export type StatusChoice = "all" | ItemState;
