export interface PlaybackSegmentView {
    readonly id: string;
    // One-based display order; durations and watched positions are seconds.
    readonly position: number;
    readonly watched: number | null;
    readonly total: number | null;
    readonly fraction: number | null;
}

export interface PlaybackView {
    readonly segments: readonly PlaybackSegmentView[];
    readonly watched: number | null;
    // Whole-item duration; null when the integration cannot establish it.
    readonly total: number | null;
}
