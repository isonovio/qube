import { itemKey, type ItemIdentity, type ItemState } from "../../../../src/data/models/item.ts";
import type { BilibiliUp } from "./feed.ts";

export interface PartMetadata {
    identifier: string;
    title: string;
    position: number;
    durationSeconds: number | null;
}

export interface BilibiliPart extends PartMetadata {
    active: boolean;
    firstSeenAt: number;
    lastSeenAt: number;
    contentChangedAt: number | null;
}

export interface BilibiliVideoMetadata {
    url: string;
    title: string;
    thumbnailUrl: string | null;
    publishedAt: number | null;
    creators: BilibiliUp[];
    parts: BilibiliPart[];
    partsComplete: boolean;
    activityAt?: number;
    firstSeenAt: number;
    metadataFetchedAt: number;
    fullMetadataFetchedAt?: number;
}

export interface PlaybackEvidence {
    viewedAt: number;
    positionSeconds: number | null;
    durationSeconds: number | null;
    completionReported: boolean;
    completionVerified?: boolean;
    reportedPart?: number | null;
}

export interface PartProgress {
    latestPlayback: PlaybackEvidence | null;
    completedAt: number | null;
    reportedCompletedAt?: number | null;
}

export interface BilibiliVideoStatus {
    state: ItemState;
    parts: Record<string, PartProgress>;
    unattributedPlayback?: PlaybackEvidence;
    knownPartIds: string[];
}

export function videoIdentity(bvid: string): ItemIdentity {
    return { integration: "bilibili", id: bvid };
}

export function videoKey(bvid: string): string {
    return itemKey(videoIdentity(bvid));
}
