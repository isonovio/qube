import type { ItemView, LibraryItem } from "../models/library.ts";
import { playbackParts, formatDuration } from "./playback.ts";

export function summarizeItem(view: ItemView): LibraryItem {
    const parts = playbackParts(view.metadata, view.status);
    const weighted = parts.every((part) => part.duration !== null && part.duration > 0);
    const watched = parts.length && parts.every((part) => part.watched !== null) ? parts.reduce((sum, part) => sum + part.watched!, 0) : null;
    return {
        ...view,
        summary: {
            feeds: view.feeds,
            sortTime: view.sortTime,
            timeLabel: view.metadata.publishedAt === null && view.sortTime !== null ? "Updated " : "",
            playback: parts.length
                ? {
                      text: `${formatDuration(watched)} / ${formatDuration(view.duration())}`,
                      segments: parts.map((part, index) => ({
                          id: String(index),
                          label: `Part ${view.metadata.parts[index]!.position}`,
                          weight: weighted ? part.duration! : 1,
                          fraction: part.fraction,
                          text: part.fraction === null ? "Progress unknown" : `${formatDuration(part.watched)} / ${formatDuration(part.duration)} recorded`,
                      })),
                  }
                : null,
        },
    };
}
