import type { ItemStatus } from "../../data/models/item.ts";

export interface ItemPart {
    duration: number | null;
    // One-based display order.
    position: number;
}

export interface ItemPartStatus {
    // Elapsed playback time in seconds.
    position: number | null;
}

export interface ItemMetadata {
    title: string;
    url: string;
    thumbnailUrl: string | null;
    publishedAt: number | null;
    parts(): readonly ItemPart[];
}

export interface ItemStatusView extends ItemStatus {
    // Same ordering as metadata.parts().
    parts(): readonly ItemPartStatus[];
}
