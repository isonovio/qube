import { feedKey } from "../../../../../src/data/models/feed.ts";
import type { VideoSnapshot } from "../../models/video-snapshot.ts";
import { videoKey, type BilibiliPart, type BilibiliVideoMetadata, type PartMetadata } from "../../models/video.ts";

function validTime(value: number): boolean {
    return Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15;
}

function validateSnapshot(snapshot: VideoSnapshot): void {
    if (
        !snapshot.bvid ||
        snapshot.id !== videoKey(snapshot.bvid) ||
        !validTime(snapshot.fetchedAt) ||
        (snapshot.metadata.publishedAt !== null && !validTime(snapshot.metadata.publishedAt))
    ) {
        throw new Error("Invalid video snapshot identity or timestamp.");
    }
    if (snapshot.partsComplete && snapshot.parts.length === 0) {
        throw new Error("A complete video snapshot must contain at least one part.");
    }
    if (snapshot.creatorsComplete && snapshot.creators.length === 0) {
        throw new Error("A complete creator snapshot must contain at least one creator.");
    }
    if (snapshot.activityAt !== undefined && !validTime(snapshot.activityAt)) throw new Error("Invalid dynamic activity timestamp.");
    const partIds = new Set<string>();
    const positions = new Set<number>();
    for (const part of snapshot.parts) {
        if (
            !/^\d+$/.test(part.cid) ||
            partIds.has(part.cid) ||
            positions.has(part.position) ||
            !Number.isSafeInteger(part.position) ||
            part.position < 1 ||
            (part.durationSeconds !== null && (!Number.isFinite(part.durationSeconds) || part.durationSeconds < 0))
        ) {
            throw new Error("Invalid or duplicate part in video snapshot.");
        }
        partIds.add(part.cid);
        positions.add(part.position);
    }
    if (snapshot.partsComplete && snapshot.parts.some((part) => part.position > snapshot.parts.length)) {
        throw new Error("Complete part positions must be consecutive.");
    }
    if (snapshot.creators.some((creator) => !creator.identity.id || creator.identity.integration !== "bilibili" || !creator.metadata.name.trim())) {
        throw new Error("Invalid creator in video snapshot.");
    }
}

function refreshPart(previous: BilibiliPart | undefined, part: PartMetadata, fetchedAt: number): BilibiliPart {
    return {
        ...previous,
        ...part,
        durationSeconds: part.durationSeconds ?? previous?.durationSeconds ?? null,
        observation: {
            ...previous?.observation,
            active: true,
            firstSeenAt: previous?.observation.firstSeenAt ?? fetchedAt,
            lastSeenAt: fetchedAt,
            contentChangedAt:
                previous && previous.durationSeconds !== null && part.durationSeconds !== null && previous.durationSeconds !== part.durationSeconds
                    ? fetchedAt
                    : (previous?.observation.contentChangedAt ?? null),
        },
    };
}

export function reconcileVideoMetadata(previous: BilibiliVideoMetadata | null, snapshot: VideoSnapshot): BilibiliVideoMetadata {
    validateSnapshot(snapshot);
    if (previous && snapshot.fetchedAt <= previous.observation.fetchedAt) return previous;

    const parts = new Map((previous?.parts.entries ?? []).map((part) => [part.cid, part]));
    const fetchedIds = new Set(snapshot.parts.map((part) => part.cid));
    if (snapshot.partsComplete) {
        for (const [id, part] of parts) {
            if (!fetchedIds.has(id)) parts.set(id, { ...part, observation: { ...part.observation, active: false } });
        }
    }
    for (const part of snapshot.parts) parts.set(part.cid, refreshPart(parts.get(part.cid), part, snapshot.fetchedAt));

    const creators = new Map((snapshot.creatorsComplete ? [] : (previous?.creators ?? [])).map((creator) => [feedKey(creator.identity), creator]));
    for (const creator of snapshot.creators) creators.set(feedKey(creator.identity), structuredClone(creator));
    return {
        ...previous,
        ...snapshot.metadata,
        publishedAt: snapshot.metadata.publishedAt ?? previous?.publishedAt ?? null,
        thumbnailUrl: snapshot.metadata.thumbnailUrl ?? previous?.thumbnailUrl ?? null,
        observation: {
            ...previous?.observation,
            firstSeenAt: previous?.observation.firstSeenAt ?? snapshot.fetchedAt,
            fetchedAt: snapshot.fetchedAt,
            completeFetchedAt: snapshot.partsComplete && snapshot.creatorsComplete ? snapshot.fetchedAt : (previous?.observation.completeFetchedAt ?? null),
        },
        activityAt: snapshot.activityAt != null || previous?.activityAt != null ? Math.max(snapshot.activityAt ?? 0, previous?.activityAt ?? 0) : null,
        creators: [...creators.values()],
        parts: { ...previous?.parts, complete: snapshot.partsComplete || (snapshot.parts.length === 0 && (previous?.parts.complete ?? false)), entries: [...parts.values()] },
    };
}
