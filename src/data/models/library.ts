import type { Item, ItemMetadata, ItemStatus } from "./item.ts";
import type { Feed, FeedMetadata, FeedUserState } from "./feed.ts";

export interface LibraryFeed {
    feed: Feed & { type: string; metadata: FeedMetadata };
    preferences: FeedUserState;
    history: "unsupported" | "not_started" | "partial" | "complete";
}

export interface PlaybackSegment {
    id: string;
    label: string;
    weight: number;
    fraction: number | null;
    text: string;
}

export interface ItemSummary {
    feeds: { id: string; name: string }[];
    sortTime: number | null;
    timeLabel: string;
    playback: { text: string; segments: PlaybackSegment[] } | null;
}

export interface LibraryItem {
    item: Item & { metadata: ItemMetadata };
    status: ItemStatus;
    summary: ItemSummary;
}
