export interface ItemIdentity {
    integration: string;
    id: string;
}

export function itemKey(identity: ItemIdentity): string {
    return JSON.stringify([identity.integration, identity.id]);
}

export const itemStates = ["unwatched", "watched", "watch_later", "ignored"] as const;
export type ItemState = (typeof itemStates)[number];

export interface ItemStatus {
    state: ItemState;
}

export interface AppItemRecord<M = unknown, S extends ItemStatus = ItemStatus> {
    identity: ItemIdentity;
    metadata: M;
    status: S;
}

export interface ItemFeed {
    itemId: string;
    feedId: string;
}
