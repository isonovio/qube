import { itemKey, type ItemIdentity, type ItemState } from "../../../../src/data/models/item.ts";
import type { BilibiliCreator } from "./feed.ts";

export interface PartMetadata {
    cid: string;
    title: string;
    position: number;
    durationSeconds: number | null;
}

export interface BilibiliPart extends PartMetadata {
    observation: { active: boolean; firstSeenAt: number; lastSeenAt: number; contentChangedAt: number | null };
}
export interface BilibiliVideoMetadata {
    url: string;
    title: string;
    thumbnailUrl: string | null;
    publishedAt: number | null;
    activityAt: number | null;
    creators: BilibiliCreator[];
    parts: { complete: boolean; entries: BilibiliPart[] };
    observation: { firstSeenAt: number; fetchedAt: number; completeFetchedAt: number | null };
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
    reportedCompletedAt: number | null;
}

export interface BilibiliVideoStatus {
    state: ItemState;
    playback: { parts: Record<string, PartProgress>; unattributed: PlaybackEvidence | null };
    knownPartIds: string[];
}

export function videoIdentity(bvid: string): ItemIdentity {
    return { integration: "bilibili", id: bvid };
}

export function videoKey(bvid: string): string {
    return itemKey(videoIdentity(bvid));
}
