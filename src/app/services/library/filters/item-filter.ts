import type { ItemView } from "#src/app/contracts/library.ts";

export interface ItemFilter {
    matches(item: ItemView): boolean;
}
