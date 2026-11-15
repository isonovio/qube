import type {
    BilibiliPart,
    BilibiliVideo,
    BilibiliVideoStatus,
    PartProgress,
    PlaybackEvidence,
} from "./video.ts";

function validTime(value: number | null): value is number {
    return (
        value !== null &&
        Number.isSafeInteger(value) &&
        value >= 0 &&
        value <= 8.64e15
    );
}

function completionTime(
    part: BilibiliPart | undefined,
    evidence: PlaybackEvidence | null,
): number | null {
    if (
        !part ||
        !evidence ||
        evidence.completionVerified === false ||
        !validTime(evidence.viewedAt)
    )
        return null;
    if (
        part.contentChangedAt !== null &&
        evidence.viewedAt < part.contentChangedAt
    )
        return null;
    if (
        evidence.durationSeconds !== null &&
        part.durationSeconds !== null &&
        evidence.durationSeconds !== part.durationSeconds
    )
        return null;
    if (evidence.completionReported) return evidence.viewedAt;
    return evidence.durationSeconds !== null &&
        evidence.durationSeconds > 0 &&
        Number.isFinite(evidence.durationSeconds) &&
        evidence.positionSeconds === evidence.durationSeconds
        ? evidence.viewedAt
        : null;
}

function latestCompletion(...times: (number | null)[]): number | null {
    const valid = times.filter(validTime);
    return valid.length > 0 ? Math.max(...valid) : null;
}

export function isPartComplete(
    part: BilibiliPart,
    progress: PartProgress | undefined,
): boolean {
    return (
        progress !== undefined &&
        validTime(progress.completedAt) &&
        (part.contentChangedAt === null ||
            progress.completedAt >= part.contentChangedAt)
    );
}

export function reconcileStatus(
    previous: BilibiliVideoStatus,
    incoming: BilibiliVideoStatus,
    item: BilibiliVideo,
): BilibiliVideoStatus {
    if (previous.itemId !== item.id || incoming.itemId !== item.id) {
        throw new Error("Status belongs to a different item.");
    }
    const metadata = new Map(item.parts.map((part) => [part.identifier, part]));
    const parts = { ...previous.parts };
    let receivedCompletion = false;
    for (const [cid, progress] of Object.entries(incoming.parts)) {
        if (!/^\d+$/.test(cid)) throw new Error("Invalid part ID in status.");
        const old = parts[cid];
        const part = metadata.get(cid);
        const completedAt = latestCompletion(
            progress.completedAt,
            completionTime(part, progress.latestPlayback),
        );
        if (
            part?.active &&
            isPartComplete(part, { latestPlayback: null, completedAt })
        )
            receivedCompletion = true;
        const evidence = progress.latestPlayback;
        const latestPlayback =
            evidence &&
            validTime(evidence.viewedAt) &&
            (!old?.latestPlayback ||
                evidence.viewedAt > old.latestPlayback.viewedAt)
                ? { ...evidence }
                : (old?.latestPlayback ?? null);
        parts[cid] = {
            latestPlayback,
            completedAt: latestCompletion(
                old?.completedAt ?? null,
                completedAt,
            ),
            ...(old?.reportedCompletedAt != null ||
            progress.reportedCompletedAt != null
                ? {
                      reportedCompletedAt: latestCompletion(
                          old?.reportedCompletedAt ?? null,
                          progress.reportedCompletedAt ?? null,
                      ),
                  }
                : {}),
        };
    }
    const knownPartIds = new Set(previous.knownPartIds);
    const active = item.parts.filter((part) => part.active);
    const addedParts = active.some(
        (part) => !knownPartIds.has(part.identifier),
    );
    for (const part of item.parts) knownPartIds.add(part.identifier);
    const allComplete =
        item.partsComplete &&
        active.length > 0 &&
        active.every((part) => isPartComplete(part, parts[part.identifier]));
    const unattributed = incoming.unattributedPlayback;
    return {
        ...previous,
        ...(unattributed &&
        validTime(unattributed.viewedAt) &&
        (!previous.unattributedPlayback ||
            unattributed.viewedAt > previous.unattributedPlayback.viewedAt)
            ? { unattributedPlayback: { ...unattributed } }
            : {}),
        parts,
        knownPartIds: [...knownPartIds],
        state:
            previous.state === "ignored"
                ? "ignored"
                : receivedCompletion && allComplete
                  ? "watched"
                  : previous.state === "watched" && addedParts
                    ? "unwatched"
                    : previous.state,
    };
}
