import type { VideoSnapshot } from "./video-snapshot.ts";

export type FeedVideoBatch = {
    videos: VideoSnapshot[];
    page: number;
    total: number;
    hasMore: boolean;
    pageSize?: number;
};
