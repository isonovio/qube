import type {
    BilibiliVideo,
    BilibiliVideoStatus,
    PlaybackEvidence,
} from "./video.ts";
import { isPartComplete } from "./video-status.ts";

export type ProgressSegment = {
    id: string;
    label: string;
    watched: number | null;
    total: number | null;
    fraction: number | null;
};
export type VideoProgress = {
    segments: ProgressSegment[];
    watched: number | null;
    total: number | null;
    completeInventory: boolean;
};

function duration(value: number | null | undefined): number | null {
    return value !== null &&
        value !== undefined &&
        Number.isFinite(value) &&
        value > 0
        ? value
        : null;
}

function segment(
    id: string,
    label: string,
    total: number | null,
    evidence: PlaybackEvidence | null,
    completed: boolean,
    stale: boolean,
): ProgressSegment {
    if (stale) return { id, label, total, watched: null, fraction: null };
    if (completed || evidence?.completionReported)
        return { id, label, total, watched: total, fraction: 1 };
    const position = evidence?.positionSeconds;
    const watched = !evidence
        ? 0
        : position !== null &&
            position !== undefined &&
            Number.isFinite(position) &&
            position >= 0 &&
            (total === null || position <= total)
          ? position
          : null;
    return {
        id,
        label,
        total,
        watched,
        fraction: watched !== null && total !== null ? watched / total : null,
    };
}

export function videoProgress(
    item: BilibiliVideo,
    status: BilibiliVideoStatus,
): VideoProgress {
    const active = item.parts
        .filter((part) => part.active)
        .toSorted((a, b) => a.position - b.position);
    let segments = active.map((part) => {
        const progress = status.parts[part.identifier];
        const evidence = progress?.latestPlayback ?? null;
        const total =
            duration(part.durationSeconds) ??
            duration(evidence?.durationSeconds);
        const stale =
            evidence !== null &&
            ((part.contentChangedAt !== null &&
                evidence.viewedAt < part.contentChangedAt) ||
                (duration(part.durationSeconds) !== null &&
                    duration(evidence.durationSeconds) !== null &&
                    part.durationSeconds !== evidence.durationSeconds));
        const completed = isPartComplete(part, progress);
        return segment(
            part.identifier,
            `Part ${part.position}`,
            total,
            evidence,
            completed,
            stale && !completed,
        );
    });
    if (active.length === 0) {
        segments = Object.entries(status.parts)
            .filter(([, progress]) => progress.latestPlayback)
            .map(([id, progress]) =>
                segment(
                    id,
                    `CID ${id}`,
                    duration(progress.latestPlayback!.durationSeconds),
                    progress.latestPlayback,
                    false,
                    false,
                ),
            );
        if (!segments.length && status.unattributedPlayback) {
            segments = [
                segment(
                    "unknown",
                    "Unidentified part",
                    duration(status.unattributedPlayback.durationSeconds),
                    status.unattributedPlayback,
                    false,
                    false,
                ),
            ];
        }
    }
    return {
        segments,
        watched:
            segments.length && segments.every((part) => part.watched !== null)
                ? segments.reduce((sum, part) => sum + part.watched!, 0)
                : null,
        total:
            segments.length && segments.every((part) => part.total !== null)
                ? segments.reduce((sum, part) => sum + part.total!, 0)
                : null,
        completeInventory: item.partsComplete && active.length > 0,
    };
}

export function formatDuration(seconds: number | null): string {
    if (seconds === null || !Number.isFinite(seconds) || seconds < 0)
        return "—";
    const value = Math.floor(seconds);
    const hours = Math.floor(value / 3600);
    const minutes = Math.floor(value / 60) % 60;
    const remainder = String(value % 60).padStart(2, "0");
    return hours
        ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}`
        : `${minutes}:${remainder}`;
}
