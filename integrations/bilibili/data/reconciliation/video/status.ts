import type { PlaybackUpdate } from "#integrations/bilibili/data/models/playback-update.ts";
import { isPartComplete } from "#integrations/bilibili/data/models/part-completion.ts";
import type { BilibiliPart, BilibiliVideoMetadata, BilibiliVideoStatus, PlaybackEvidence } from "#integrations/bilibili/data/models/video.ts";

function validTime(value: number | null): value is number {
    return value !== null && Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15;
}

function completionTime(part: BilibiliPart | undefined, evidence: PlaybackEvidence): number | null {
    if (!part || evidence.completionVerified === false || !validTime(evidence.viewedAt)) return null;
    if (part.observation.contentChangedAt !== null && evidence.viewedAt < part.observation.contentChangedAt) return null;
    if (evidence.durationSeconds !== null && part.durationSeconds !== null && evidence.durationSeconds !== part.durationSeconds) return null;
    if (evidence.completionReported) return evidence.viewedAt;
    return evidence.durationSeconds !== null && evidence.durationSeconds > 0 && Number.isFinite(evidence.durationSeconds) && evidence.positionSeconds === evidence.durationSeconds
        ? evidence.viewedAt
        : null;
}

function latestCompletion(...times: (number | null)[]): number | null {
    const valid = times.filter(validTime);
    return valid.length > 0 ? Math.max(...valid) : null;
}

export function reconcileVideoStatus(previous: BilibiliVideoStatus, incoming: PlaybackUpdate, item: BilibiliVideoMetadata): BilibiliVideoStatus {
    const metadata = new Map(item.parts.entries.map((part) => [part.cid, part]));
    const parts = { ...previous.playback.parts };
    let receivedCompletion = false;
    for (const [cid, evidence] of Object.entries(incoming.parts)) {
        if (!/^\d+$/.test(cid)) throw new Error("Invalid part ID in status.");
        const old = parts[cid];
        const part = metadata.get(cid);
        const completedAt = completionTime(part, evidence);
        if (part?.observation.active && isPartComplete(part, { latestPlayback: null, completedAt, reportedCompletedAt: null })) receivedCompletion = true;
        const latestPlayback =
            validTime(evidence.viewedAt) && (!old?.latestPlayback || evidence.viewedAt > old.latestPlayback.viewedAt) ? { ...evidence } : (old?.latestPlayback ?? null);
        parts[cid] = {
            ...old,
            latestPlayback,
            completedAt: latestCompletion(old?.completedAt ?? null, completedAt),
            reportedCompletedAt: latestCompletion(
                old?.reportedCompletedAt ?? null,
                evidence.completionReported || (evidence.durationSeconds !== null && evidence.durationSeconds > 0 && evidence.positionSeconds === evidence.durationSeconds)
                    ? evidence.viewedAt
                    : null,
            ),
        };
    }
    const knownPartIds = new Set(previous.knownPartIds);
    const active = item.parts.entries.filter((part) => part.observation.active);
    const addedParts = active.some((part) => !knownPartIds.has(part.cid));
    for (const part of item.parts.entries) knownPartIds.add(part.cid);
    const allComplete = item.parts.complete && active.length > 0 && active.every((part) => isPartComplete(part, parts[part.cid]));
    const unattributed = incoming.unattributed;
    return {
        ...previous,
        playback: {
            ...previous.playback,
            parts,
            unattributed:
                unattributed && validTime(unattributed.viewedAt) && (!previous.playback.unattributed || unattributed.viewedAt > previous.playback.unattributed.viewedAt)
                    ? { ...unattributed }
                    : previous.playback.unattributed,
        },
        knownPartIds: [...knownPartIds],
        state: previous.state === "ignored" ? "ignored" : receivedCompletion && allComplete ? "watched" : previous.state === "watched" && addedParts ? "unwatched" : previous.state,
    };
}
