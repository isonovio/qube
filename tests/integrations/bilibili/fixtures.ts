import { bilibiliUp } from "../../../integrations/bilibili/models/feed.ts";
import {
    videoId,
    type BilibiliVideo,
    type BilibiliVideoStatus,
} from "../../../integrations/bilibili/models/video.ts";
import type { VideoSnapshot } from "../../../integrations/bilibili/models/video-refresh.ts";

export function snapshot(fetchedAt: number = 1000): VideoSnapshot {
    return {
        id: videoId("BVexample"),
        type: "bilibili_video",
        bvid: "BVexample",
        metadata: {
            url: "https://www.bilibili.com/video/BVexample/",
            title: "Video",
            thumbnailUrl: null,
            publishedAt: 500,
        },
        fetchedAt,
        creators: [bilibiliUp("10", "Creator")],
        creatorsComplete: true,
        parts: [
            {
                identifier: "101",
                position: 1,
                title: "First",
                durationSeconds: 60,
            },
            {
                identifier: "202",
                position: 2,
                title: "Second",
                durationSeconds: 120,
            },
        ],
        partsComplete: true,
    };
}

export function status(item: BilibiliVideo): BilibiliVideoStatus {
    return {
        itemId: item.id,
        type: "bilibili_video",
        state: "unwatched",
        knownPartIds: item.parts.map((part) => part.identifier),
        parts: {},
    };
}
