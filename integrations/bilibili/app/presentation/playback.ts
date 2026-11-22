import type { PlaybackSegmentView, PlaybackView } from "#src/app/contracts/playback.ts";
import { isPartComplete } from "#integrations/bilibili/data/models/part-completion.ts";
import type { BilibiliVideoMetadata, BilibiliVideoStatus, PlaybackEvidence } from "#integrations/bilibili/data/models/video.ts";
function duration(value: number | null | undefined): number | null {
    return value !== null && value !== undefined && Number.isFinite(value) && value > 0 ? value : null;
}

function segment(id: string, position: number, total: number | null, evidence: PlaybackEvidence | null, completed: boolean, stale: boolean): PlaybackSegmentView {
    if (stale) return { id, position, total, watched: null, fraction: null };
    if (completed || evidence?.completionReported) return { id, position, total, watched: total, fraction: total === null ? null : 1 };
    const elapsed = evidence?.positionSeconds;
    const watched = !evidence ? 0 : elapsed !== null && elapsed !== undefined && Number.isFinite(elapsed) && elapsed >= 0 && (total === null || elapsed <= total) ? elapsed : null;
    return {
        id,
        position,
        total,
        watched,
        fraction: watched !== null && total !== null ? watched / total : null,
    };
}

export function videoProgress(item: BilibiliVideoMetadata, status: BilibiliVideoStatus): PlaybackView {
    const active = item.parts.entries.filter((part) => part.observation.active).toSorted((a, b) => a.position - b.position);
    let segments = active.map((part) => {
        const progress = status.playback.parts[part.cid];
        const evidence = progress?.latestPlayback ?? null;
        const total = duration(part.durationSeconds) ?? duration(evidence?.durationSeconds);
        const stale =
            evidence !== null &&
            ((part.observation.contentChangedAt !== null && evidence.viewedAt < part.observation.contentChangedAt) ||
                (duration(part.durationSeconds) !== null && duration(evidence.durationSeconds) !== null && part.durationSeconds !== evidence.durationSeconds));
        const completed = isPartComplete(part, progress);
        return segment(part.cid, part.position, total, evidence, completed, stale && !completed);
    });
    if (active.length === 0) {
        segments = Object.entries(status.playback.parts)
            .filter(([, progress]) => progress.latestPlayback)
            .map(([id, progress], index) => segment(id, index + 1, duration(progress.latestPlayback!.durationSeconds), progress.latestPlayback, false, false));
        if (!segments.length && status.playback.unattributed) {
            segments = [segment("unknown", 1, duration(status.playback.unattributed.durationSeconds), status.playback.unattributed, false, false)];
        }
    }
    return {
        segments,
        watched: segments.length && segments.every((part) => part.watched !== null) ? segments.reduce((sum, part) => sum + part.watched!, 0) : null,
        total: item.parts.complete && active.length > 0 && segments.every((part) => part.total !== null) ? segments.reduce((sum, part) => sum + part.total!, 0) : null,
    };
}
