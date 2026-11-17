import type { ItemView } from "../../../contracts/library.ts";
import type { PlaybackViewModel } from "../../../contracts/cards.ts";
import { playbackParts, formatDuration } from "./playback.ts";

export function createPlaybackViewModel(view: ItemView): PlaybackViewModel | null {
    const parts = playbackParts(view.metadata, view.status);
    if (!parts.length) return null;
    const metadataParts = view.metadata.parts();
    const weighted = parts.every((part) => part.duration !== null && part.duration > 0);
    const watched = parts.every((part) => part.watched !== null) ? parts.reduce((sum, part) => sum + part.watched!, 0) : null;
    return {
        text: `${formatDuration(watched)} / ${formatDuration(view.duration())}`,
        segments: parts.map((part, index) => ({
            id: String(index),
            label: `Part ${metadataParts[index]!.position}`,
            weight: weighted ? part.duration! : 1,
            fraction: part.fraction,
            text: part.fraction === null ? "Progress unknown" : `${formatDuration(part.watched)} / ${formatDuration(part.duration)} recorded`,
        })),
    };
}
