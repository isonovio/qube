import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "../models/video.ts";
import { migrateCreator } from "./creator.ts";
import { object } from "./object.ts";

export function migrateVideoMetadata(value: unknown): BilibiliVideoMetadata {
    const source = object(value);
    if (!Array.isArray(source.parts)) {
        if (!Array.isArray(source.parts?.entries) || !source.observation) throw new Error("Invalid video metadata.");
        return source as BilibiliVideoMetadata;
    }
    const { parts, partsComplete, firstSeenAt, metadataFetchedAt, fullMetadataFetchedAt, ...rest } = source;
    if (!Number.isSafeInteger(metadataFetchedAt) || !Number.isSafeInteger(firstSeenAt) || !Array.isArray(source.creators)) throw new Error("Invalid legacy video metadata.");
    return {
        ...rest,
        activityAt: source.activityAt ?? null,
        creators: source.creators.map(migrateCreator),
        parts: {
            complete: partsComplete,
            entries: parts.map((value: unknown) => {
                const { identifier, active, firstSeenAt, lastSeenAt, contentChangedAt, ...part } = object(value);
                if (typeof identifier !== "string" || !/^\d+$/.test(identifier)) throw new Error("Invalid legacy part identity.");
                return { ...part, cid: identifier, observation: { active, firstSeenAt, lastSeenAt, contentChangedAt: contentChangedAt ?? null } };
            }),
        },
        observation: { firstSeenAt, fetchedAt: metadataFetchedAt, completeFetchedAt: fullMetadataFetchedAt ?? null },
    } as BilibiliVideoMetadata;
}
export function migrateVideoStatus(value: unknown): BilibiliVideoStatus {
    const source = object(value);
    if (source.playback) return source as BilibiliVideoStatus;
    const { parts, unattributedPlayback, ...rest } = source;
    if (!Array.isArray(source.knownPartIds)) throw new Error("Invalid legacy video status.");
    return {
        ...rest,
        playback: {
            parts: Object.fromEntries(
                Object.entries(object(parts)).map(([cid, progress]) => [cid, { ...object(progress), reportedCompletedAt: object(progress).reportedCompletedAt ?? null }]),
            ),
            unattributed: unattributedPlayback ?? null,
        },
    } as BilibiliVideoStatus;
}
