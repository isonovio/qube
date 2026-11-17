import type { ActionControl } from "./controls.ts";

export interface ItemCardViewModel {
    id: string;
    title: string;
    url: string;
    thumbnailUrl: string | null;
    date: string;
    tint: "none" | "recent" | "today" | "week";
    tone: "normal" | "watched" | "later" | "ignored";
    feeds: readonly { id: string; name: string; select?: () => void }[];
    actions: readonly ActionControl[];
    playback: PlaybackViewModel | null;
    selecting: boolean;
    selected: boolean;
    available: boolean;
    toggleSelection(): void;
    loadingDetails: boolean;
    detailError: string;
    retry: ActionControl;
    visible(value: boolean): void;
}

export interface PlaybackViewModel {
    readonly text: string;
    readonly segments: readonly PlaybackSegmentViewModel[];
}

export interface PlaybackSegmentViewModel {
    id: string;
    label: string;
    weight: number;
    fraction: number | null;
    text: string;
}
