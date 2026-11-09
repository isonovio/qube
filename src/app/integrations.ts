import { bilibiliVideoIntegration } from "../../integrations/bilibili/index.ts";
import type { BilibiliVideo, BilibiliVideoStatus } from "../../integrations/bilibili/models/video.ts";
import type { BilibiliUp } from "../../integrations/bilibili/models/feed.ts";

export type AppItem = BilibiliVideo;
export type AppFeed = BilibiliUp;
export type AppItemStatus = BilibiliVideoStatus;

export const itemIntegrations = {
    bilibili_video: bilibiliVideoIntegration,
};
