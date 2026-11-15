import type { Item, ItemMetadata } from "../../../src/data/models/item.ts";
import type { BilibiliUp } from "./feed.ts";
import {
    videoId,
    type BilibiliPart,
    type BilibiliVideo,
    type PartMetadata,
} from "./video.ts";

export interface VideoSnapshot extends Item {
    type: "bilibili_video";
    bvid: string;
    metadata: ItemMetadata;
    fetchedAt: number;
    creators: BilibiliUp[];
    creatorsComplete: boolean;
    parts: PartMetadata[];
    partsComplete: boolean;
    activityAt?: number;
}

function validTime(value: number): boolean {
    return Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15;
}

function validateSnapshot(snapshot: VideoSnapshot): void {
    if (
        !snapshot.bvid ||
        snapshot.id !== videoId(snapshot.bvid) ||
        !validTime(snapshot.fetchedAt) ||
        (snapshot.metadata.publishedAt !== null &&
            !validTime(snapshot.metadata.publishedAt))
    ) {
        throw new Error("Invalid video snapshot identity or timestamp.");
    }
    if (snapshot.partsComplete && snapshot.parts.length === 0) {
        throw new Error(
            "A complete video snapshot must contain at least one part.",
        );
    }
    if (snapshot.creatorsComplete && snapshot.creators.length === 0) {
        throw new Error(
            "A complete creator snapshot must contain at least one creator.",
        );
    }
    if (snapshot.activityAt !== undefined && !validTime(snapshot.activityAt))
        throw new Error("Invalid dynamic activity timestamp.");
    const partIds = new Set<string>();
    const positions = new Set<number>();
    for (const part of snapshot.parts) {
        if (
            !/^\d+$/.test(part.identifier) ||
            partIds.has(part.identifier) ||
            positions.has(part.position) ||
            !Number.isSafeInteger(part.position) ||
            part.position < 1 ||
            (part.durationSeconds !== null &&
                (!Number.isFinite(part.durationSeconds) ||
                    part.durationSeconds < 0))
        ) {
            throw new Error("Invalid or duplicate part in video snapshot.");
        }
        partIds.add(part.identifier);
        positions.add(part.position);
    }
    if (
        snapshot.partsComplete &&
        snapshot.parts.some((part) => part.position > snapshot.parts.length)
    ) {
        throw new Error("Complete part positions must be consecutive.");
    }
    if (
        snapshot.creators.some(
            (creator) =>
                !creator.mid ||
                !creator.metadata.name.trim() ||
                creator.id !== `bilibili:up:${encodeURIComponent(creator.mid)}`,
        )
    ) {
        throw new Error("Invalid creator in video snapshot.");
    }
}

function refreshPart(
    previous: BilibiliPart | undefined,
    part: PartMetadata,
    fetchedAt: number,
): BilibiliPart {
    if (!previous) {
        return {
            ...part,
            active: true,
            firstSeenAt: fetchedAt,
            lastSeenAt: fetchedAt,
            contentChangedAt: null,
        };
    }
    const durationChanged =
        previous.durationSeconds !== null &&
        part.durationSeconds !== null &&
        previous.durationSeconds !== part.durationSeconds;
    return {
        ...previous,
        ...part,
        durationSeconds: part.durationSeconds ?? previous.durationSeconds,
        active: true,
        lastSeenAt: fetchedAt,
        contentChangedAt: durationChanged
            ? fetchedAt
            : previous.contentChangedAt,
    };
}

export function reconcileMetadata(
    previous: BilibiliVideo | null,
    snapshot: VideoSnapshot,
): BilibiliVideo {
    validateSnapshot(snapshot);
    if (previous && previous.id !== snapshot.id)
        throw new Error("Cannot reconcile metadata for a different video.");
    if (previous && snapshot.fetchedAt <= previous.metadataFetchedAt)
        return previous;

    const parts = new Map(
        (previous?.parts ?? []).map((part) => [part.identifier, part]),
    );
    const fetchedIds = new Set(snapshot.parts.map((part) => part.identifier));
    if (snapshot.partsComplete) {
        for (const [id, part] of parts) {
            if (!fetchedIds.has(id)) parts.set(id, { ...part, active: false });
        }
    }
    for (const part of snapshot.parts)
        parts.set(
            part.identifier,
            refreshPart(parts.get(part.identifier), part, snapshot.fetchedAt),
        );

    const creators = new Map(
        (snapshot.creatorsComplete ? [] : (previous?.creators ?? [])).map(
            (creator) => [creator.id, creator],
        ),
    );
    for (const creator of snapshot.creators)
        creators.set(creator.id, structuredClone(creator));
    return {
        id: snapshot.id,
        type: "bilibili_video",
        bvid: snapshot.bvid,
        metadata: {
            ...snapshot.metadata,
            publishedAt:
                snapshot.metadata.publishedAt ??
                previous?.metadata.publishedAt ??
                null,
            thumbnailUrl:
                snapshot.metadata.thumbnailUrl ??
                previous?.metadata.thumbnailUrl ??
                null,
        },
        firstSeenAt: previous?.firstSeenAt ?? snapshot.fetchedAt,
        metadataFetchedAt: snapshot.fetchedAt,
        fullMetadataFetchedAt:
            snapshot.partsComplete && snapshot.creatorsComplete
                ? snapshot.fetchedAt
                : previous?.fullMetadataFetchedAt,
        ...(snapshot.activityAt !== undefined ||
        previous?.activityAt !== undefined
            ? {
                  activityAt: Math.max(
                      snapshot.activityAt ?? 0,
                      previous?.activityAt ?? 0,
                  ),
              }
            : {}),
        partsComplete:
            snapshot.partsComplete ||
            (snapshot.parts.length === 0 && (previous?.partsComplete ?? false)),
        creators: [...creators.values()],
        parts: [...parts.values()],
    };
}
