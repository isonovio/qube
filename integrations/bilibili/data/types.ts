import { bilibiliVideoIntegration } from "../index.ts";
import type { BilibiliVideo, BilibiliVideoStatus } from "../models/video.ts";
import type { BilibiliUp } from "../models/feed.ts";

export type AppItem = BilibiliVideo;
export type AppFeed = BilibiliUp;
export type AppItemStatus = BilibiliVideoStatus;

export const itemIntegrations = {
    bilibili_video: bilibiliVideoIntegration,
};
