import type { AppItemRecord } from "./item.ts";
import type { AppFeedRecord } from "./feed.ts";

export interface LibraryFeed extends AppFeedRecord {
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

export interface ItemView extends AppItemRecord {
    feeds: { id: string; name: string }[];
    sortTime: number | null;
    // Whole-item duration; null when the integration cannot establish it.
    duration(): number | null;
}

export interface LibraryItem extends ItemView {
    summary: ItemSummary;
}
