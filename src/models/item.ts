export interface Item {
    id: string;
}

export interface ItemMetadata {
    url: string;
    title: string;
    thumbnailUrl: string | null;
    publishedAt: number | null;
}

export interface ItemStatus {
    itemId: string;
    ignored: boolean;
    watched: boolean;
}

export interface ItemFeed {
    itemId: string;
    feedId: string;
}
