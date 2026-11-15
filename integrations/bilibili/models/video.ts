import type {
    Item,
    ItemFeed,
    ItemMetadata,
    ItemStatus,
} from "../../../src/data/models/item.ts";
import type { BilibiliUp } from "./feed.ts";

export type PartMetadata = {
    identifier: string;
    title: string;
    position: number;
    durationSeconds: number | null;
};

export type BilibiliPart = PartMetadata & {
    active: boolean;
    firstSeenAt: number;
    lastSeenAt: number;
    contentChangedAt: number | null;
};

export interface BilibiliVideo extends Item {
    type: "bilibili_video";
    metadata: ItemMetadata;
    bvid: string;
    creators: BilibiliUp[];
    parts: BilibiliPart[];
    partsComplete: boolean;
    firstSeenAt: number;
    metadataFetchedAt: number;
    fullMetadataFetchedAt?: number;
    activityAt?: number;
}

export type PlaybackEvidence = {
    viewedAt: number;
    positionSeconds: number | null;
    durationSeconds: number | null;
    completionReported: boolean;
    completionVerified?: boolean;
    reportedPart?: number | null;
};

export type PartProgress = {
    latestPlayback: PlaybackEvidence | null;
    completedAt: number | null;
    reportedCompletedAt?: number | null;
};

export interface BilibiliVideoStatus extends ItemStatus {
    unattributedPlayback?: PlaybackEvidence;
    type: "bilibili_video";
    parts: Record<string, PartProgress>;
    knownPartIds: string[];
}

export function videoId(bvid: string): string {
    return `bilibili:video:${encodeURIComponent(bvid)}`;
}

export function videoFeeds(item: BilibiliVideo): ItemFeed[] {
    return item.creators.map((creator) => ({
        itemId: item.id,
        feedId: creator.id,
    }));
}
