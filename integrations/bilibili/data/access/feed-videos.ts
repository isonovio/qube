import type { FeedVideoBatch } from "../models/feed-video-batch.ts";
import type { BilibiliCreator, BilibiliUpStatus } from "../models/feed.ts";

export interface FeedVideosAccess {
    loadFeed(feedId: string): Promise<{ feed: BilibiliCreator; status: BilibiliUpStatus | null } | null>;
    applyPage(feedId: string, revision: number, page: FeedVideoBatch, refresh?: { headIds: string[] | null }): Promise<void>;
}
