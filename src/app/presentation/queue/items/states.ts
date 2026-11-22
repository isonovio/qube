import type { ActionControl } from "#src/app/contracts/controls.ts";
import type { ItemState } from "#src/data/models/item.ts";

export type ItemTone = "normal" | "watched" | "later" | "ignored";

export interface ItemStateWording {
    readonly name: string;
    readonly bulk: string;
    readonly tone: ItemTone;
    readonly toggle?: { readonly label: string; readonly icon: NonNullable<ActionControl["icon"]> };
}

export const stateWording: Record<ItemState, ItemStateWording> = {
    unwatched: { name: "Unwatched", bulk: "Unset Status", tone: "normal" },
    watch_later: { name: "Watch Later", bulk: "Watch Later", tone: "later", toggle: { label: "Watch Later", icon: "clock" } },
    watched: { name: "Watched", bulk: "Mark Watched", tone: "watched", toggle: { label: "Mark Watched", icon: "check" } },
    ignored: { name: "Ignored", bulk: "Ignore", tone: "ignored", toggle: { label: "Ignored", icon: "ignore" } },
};
