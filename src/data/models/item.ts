export interface Item {
    id: string;
}

export interface ItemMetadata {
    url: string;
    title: string;
    thumbnailUrl: string | null;
    publishedAt: number | null;
}

export const itemStates = [
    "unwatched",
    "watched",
    "watch_later",
    "ignored",
] as const;
export type ItemState = (typeof itemStates)[number];

export interface ItemStatus {
    itemId: string;
    state: ItemState;
}

export interface ItemFeed {
    itemId: string;
    feedId: string;
}
