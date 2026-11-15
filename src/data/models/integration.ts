import type { Item, ItemStatus } from "./item.ts";

export interface ItemIntegration<
    I extends Item,
    S extends ItemStatus,
    Snapshot extends Item,
> {
    reconcileMetadata(previous: I | null, snapshot: Snapshot): I;
    reconcileStatus(previous: S, incoming: S, item: I): S;
}
