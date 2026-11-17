import type { ItemView } from "../../../contracts/library.ts";
import type { ItemCardModel } from "../../../contracts/cards.ts";
import { playbackParts, formatDuration } from "./playback.ts";

export function playbackModel(view: ItemView): ItemCardModel["playback"] {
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
