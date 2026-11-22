import { isTimestamp } from "./timestamp.ts";
import type { BilibiliPart, PartProgress } from "./video.ts";
export function isPartComplete(part: BilibiliPart, progress: PartProgress | undefined): boolean {
    return progress !== undefined && isTimestamp(progress.completedAt) && (part.observation.contentChangedAt === null || progress.completedAt >= part.observation.contentChangedAt);
}
