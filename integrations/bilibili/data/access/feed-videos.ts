import type { BilibiliUp, BilibiliUpStatus } from "../models/feed.ts";
import type { VideoSnapshot } from "../models/video-snapshot.ts";

export type FeedVideoPage = {
    videos: VideoSnapshot[];
    page: number;
    total: number;
    hasMore: boolean;
    pageSize?: number;
};

export interface FeedVideosAccess {
    loadFeed(feedId: string): Promise<{ feed: BilibiliUp; status: BilibiliUpStatus | null } | null>;
    applyPage(feedId: string, revision: number, page: FeedVideoPage, refresh?: { headIds: string[] | null }): Promise<void>;
}
