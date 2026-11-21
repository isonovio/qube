import type { BilibiliPart, PartProgress } from "./video.ts";
export function isPartComplete(part: BilibiliPart, progress: PartProgress | undefined): boolean {
    return (
        progress !== undefined &&
        progress.completedAt !== null &&
        Number.isSafeInteger(progress.completedAt) &&
        progress.completedAt >= 0 &&
        progress.completedAt <= 8.64e15 &&
        (part.observation.contentChangedAt === null || progress.completedAt >= part.observation.contentChangedAt)
    );
}
