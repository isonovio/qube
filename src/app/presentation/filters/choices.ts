import { feedPriorities, type FeedPriority, isFeedPriority } from "#src/data/models/feed.ts";
import type { ItemState } from "#src/data/models/item.ts";

export const priorities = [...feedPriorities, null] as const;

const priorityNames: Record<FeedPriority, string> = {
    1: "All Checked",
    2: "Check New",
    3: "Watch Next",
    4: "Listen Next",
    5: "Can Watch",
    6: "Can Listen",
    7: "Other",
};

export function priorityLabel(priority: number): string {
    return isFeedPriority(priority) ? `${priority} ${priorityNames[priority]}` : String(priority);
}

export type StatusChoice = "all" | ItemState;
