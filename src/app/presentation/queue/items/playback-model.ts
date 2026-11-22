import type { PlaybackView } from "../../../contracts/playback.ts";
import type { PlaybackViewModel } from "../../../contracts/cards.ts";
import { formatDuration } from "../../format/duration.ts";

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
