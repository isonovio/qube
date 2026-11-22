import type { PlaybackView } from "#src/app/contracts/playback.ts";
import { formatDuration } from "#src/app/presentation/format/duration.ts";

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

export function createPlaybackViewModel(playback: PlaybackView): PlaybackViewModel | null {
    const parts = playback.segments;
    if (!parts.length) return null;
    const weighted = parts.every((part) => part.total !== null && part.total > 0);
    return {
        text: `${formatDuration(playback.watched)} / ${formatDuration(playback.total)}`,
        segments: parts.map((part) => ({
            id: part.id,
            label: `Part ${part.position}`,
            weight: weighted ? part.total! : 1,
            fraction: part.fraction,
            text: part.fraction === null ? "Progress unknown" : `${formatDuration(part.watched)} / ${formatDuration(part.total)} recorded`,
        })),
    };
}
