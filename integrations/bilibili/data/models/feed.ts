import { feedKey, type AppFeedRecord, type FeedIdentity, type FeedMetadata, type FeedStatus } from "../../../../src/data/models/feed.ts";

export interface BilibiliUp {
    id: string;
    type: "bilibili_up";
    metadata: FeedMetadata;
    mid: string;
}

export function bilibiliUp(mid: string, name: string, thumbnailUrl: string | null = null): BilibiliUp {
    return {
        id: feedKey(upIdentity(mid)),
        type: "bilibili_up",
        mid,
        metadata: {
            url: `https://space.bilibili.com/${encodeURIComponent(mid)}`,
            name,
            thumbnailUrl,
        },
    };
}

export interface BilibiliUpStatus extends FeedStatus {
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

export function upIdentity(mid: string): FeedIdentity {
    return { integration: "bilibili", id: mid };
}
export function upFeed(feed: BilibiliUp): Pick<AppFeedRecord, "identity" | "metadata"> {
    if (!feed.mid || feed.id !== feedKey(upIdentity(feed.mid))) throw new Error("Invalid feed identity.");
    return { identity: upIdentity(feed.mid), metadata: feed.metadata };
}
