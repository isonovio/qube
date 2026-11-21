import { bilibiliUp } from "../../../integrations/bilibili/data/models/feed.ts";
import type { VideoSnapshot } from "../../../integrations/bilibili/data/models/video-snapshot.ts";
import { videoKey, type BilibiliVideoMetadata, type BilibiliVideoStatus } from "../../../integrations/bilibili/data/models/video.ts";
export function snapshot(fetchedAt: number = 1000): VideoSnapshot {
    return {
        id: videoKey("BVexample"),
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
                position: 1,
                title: "First",
                durationSeconds: 60,
                cid: "101",
            },
            {
                position: 2,
                title: "Second",
                durationSeconds: 120,
                cid: "202",
            },
        ],
        partsComplete: true,
    };
}
export function status(item: BilibiliVideoMetadata): BilibiliVideoStatus {
    return {
        state: "unwatched",
        knownPartIds: item.parts.entries.map((part) => part.cid),
        playback: {
            parts: {},
            unattributed: null,
        },
    };
}
