export interface ItemIdentity {
    integration: string;
    id: string;
}

export function itemKey(identity: ItemIdentity): string {
    return JSON.stringify([identity.integration, identity.id]);
}

export interface ItemPart {
    duration: number | null;
    // One-based display order.
    position: number;
}

export interface ItemMetadata {
    title: string;
    url: string;
    thumbnailUrl: string | null;
    publishedAt: number | null;
    parts: ItemPart[];
}

export const itemStates = ["unwatched", "watched", "watch_later", "ignored"] as const;
export type ItemState = (typeof itemStates)[number];

export interface ItemPartStatus {
    // Elapsed playback time in seconds.
    position: number | null;
}

export interface ItemStatus {
    state: ItemState;
    // Same indexes as metadata.parts.
    parts: ItemPartStatus[];
}

export interface AppItemRecord<M = ItemMetadata, S extends Pick<ItemStatus, "state"> = ItemStatus> {
    identity: ItemIdentity;
    metadata: M;
    status: S;
}

export interface ItemFeed {
    itemId: string;
    feedId: string;
}
