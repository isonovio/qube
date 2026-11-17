import type { ItemView } from "./library.ts";

export interface ItemFilter {
    matches(item: ItemView): boolean;
}
