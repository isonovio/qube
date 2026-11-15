import type {
    Feed,
    FeedMetadata,
    FeedUserState,
} from "../../../src/data/models/feed.ts";

export interface BilibiliUp extends Feed {
    type: "bilibili_up";
    metadata: FeedMetadata;
    mid: string;
}

export function bilibiliUp(
    mid: string,
    name: string,
    thumbnailUrl: string | null = null,
): BilibiliUp {
    return {
        id: `bilibili:up:${encodeURIComponent(mid)}`,
        type: "bilibili_up",
        mid,
        metadata: {
            url: `https://space.bilibili.com/${encodeURIComponent(mid)}`,
            name,
            thumbnailUrl,
        },
    };
}

export interface BilibiliUpStatus extends FeedUserState {
    videoCursor?: {
        pageSize?: number;
        nextPage: number | null;
        total: number;
        seenIds: string[];
    };
    videoHeadIds?: string[];
    videosRevision?: number;
    videosFetchedAt?: number;
}
