import type { ItemState } from "#src/data/models/item.ts";
import { isPartComplete } from "#integrations/bilibili/data/models/part-completion.ts";
import type { PlaybackUpdate } from "#integrations/bilibili/data/models/playback-update.ts";
import { isTimestamp } from "#integrations/bilibili/data/models/timestamp.ts";
import type { BilibiliPart, BilibiliVideoMetadata, BilibiliVideoStatus, PartProgress, PlaybackEvidence } from "#integrations/bilibili/data/models/video.ts";

function playedToEnd(evidence: PlaybackEvidence): boolean {
    return evidence.durationSeconds !== null && evidence.durationSeconds > 0 && evidence.positionSeconds === evidence.durationSeconds;
}

// When this evidence proves the part was finished: it must be verified, postdate the part's last content change and agree with its duration.
function completionTime(part: BilibiliPart | undefined, evidence: PlaybackEvidence): number | null {
    if (!part || evidence.completionVerified === false || !isTimestamp(evidence.viewedAt)) return null;
    if (part.observation.contentChangedAt !== null && evidence.viewedAt < part.observation.contentChangedAt) return null;
    if (evidence.durationSeconds !== null && part.durationSeconds !== null && evidence.durationSeconds !== part.durationSeconds) return null;
    return evidence.completionReported || (playedToEnd(evidence) && Number.isFinite(evidence.durationSeconds)) ? evidence.viewedAt : null;
}

function latest(...times: (number | null)[]): number | null {
    const valid = times.filter(isTimestamp);
    return valid.length > 0 ? Math.max(...valid) : null;
}

function newerEvidence(previous: PlaybackEvidence | null, incoming: PlaybackEvidence | null): PlaybackEvidence | null {
    return incoming && isTimestamp(incoming.viewedAt) && (!previous || incoming.viewedAt > previous.viewedAt) ? { ...incoming } : previous;
}

// Playback keeps the newest evidence; completion times only ever move forward.
function mergeProgress(previous: PartProgress | undefined, part: BilibiliPart | undefined, evidence: PlaybackEvidence): PartProgress {
    const reportedAt = evidence.completionReported || playedToEnd(evidence) ? evidence.viewedAt : null;
    return {
        ...previous,
        latestPlayback: newerEvidence(previous?.latestPlayback ?? null, evidence),
        completedAt: latest(previous?.completedAt ?? null, completionTime(part, evidence)),
        reportedCompletedAt: latest(previous?.reportedCompletedAt ?? null, reportedAt),
    };
}

function provesCompletion(part: BilibiliPart | undefined, evidence: PlaybackEvidence): boolean {
    return !!part?.observation.active && isPartComplete(part, { latestPlayback: null, completedAt: completionTime(part, evidence), reportedCompletedAt: null });
}

// Ignored is never changed. Fresh completion of every active part marks the item watched; a part not seen before reopens a watched item.
function nextState(previous: ItemState, completed: boolean, partsAdded: boolean): ItemState {
    if (previous === "ignored") return "ignored";
    if (completed) return "watched";
    return previous === "watched" && partsAdded ? "unwatched" : previous;
}

export function reconcileVideoStatus(previous: BilibiliVideoStatus, incoming: PlaybackUpdate, item: BilibiliVideoMetadata): BilibiliVideoStatus {
    const evidence = Object.entries(incoming.parts);
    if (evidence.some(([cid]) => !/^\d+$/.test(cid))) throw new Error("Invalid part ID in status.");
    const inventory = new Map(item.parts.entries.map((part) => [part.cid, part]));
    const parts = { ...previous.playback.parts };
    for (const [cid, update] of evidence) parts[cid] = mergeProgress(parts[cid], inventory.get(cid), update);

    const active = item.parts.entries.filter((part) => part.observation.active);
    const receivedCompletion = evidence.some(([cid, update]) => provesCompletion(inventory.get(cid), update));
    const allComplete = item.parts.complete && active.length > 0 && active.every((part) => isPartComplete(part, parts[part.cid]));
    const partsAdded = active.some((part) => !previous.knownPartIds.includes(part.cid));
    return {
        ...previous,
        playback: { ...previous.playback, parts, unattributed: newerEvidence(previous.playback.unattributed, incoming.unattributed) },
        knownPartIds: [...new Set([...previous.knownPartIds, ...item.parts.entries.map((part) => part.cid)])],
        state: nextState(previous.state, receivedCompletion && allComplete, partsAdded),
    };
}
