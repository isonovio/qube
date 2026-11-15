import type { HistoryRecord } from "../apis/history.ts";
import type { VideoMetadata, VideoPart } from "../apis/video.ts";

export type PartComparison = {
    status: "matched" | "number-only" | "conflict" | "missing";
    part: VideoPart | null;
    durationMatches: boolean | null;
};

export function compareHistoryPart(
    record: HistoryRecord,
    metadata: VideoMetadata,
): PartComparison {
    if (record.identifier !== metadata.identifier) {
        return { status: "conflict", part: null, durationMatches: null };
    }
    const part =
        record.contentId !== null
            ? metadata.parts.find(
                  (part) => part.identifier === record.contentId,
              )
            : metadata.parts.find((part) => part.page === record.part);
    if (!part) return { status: "missing", part: null, durationMatches: null };
    if (record.part !== null && part.page !== record.part) {
        return { status: "conflict", part, durationMatches: null };
    }
    return {
        status: record.contentId === null ? "number-only" : "matched",
        part,
        durationMatches:
            record.durationSeconds === null || part.durationSeconds === null
                ? null
                : record.durationSeconds === part.durationSeconds,
    };
}
