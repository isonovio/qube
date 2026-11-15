import type { VideoSnapshot } from "../models/video-refresh.ts";
import { videoId } from "../models/video.ts";
import { bilibiliUp } from "../models/feed.ts";
import type { VideoMetadata } from "../apis/video.ts";

export function videoSnapshot(
    metadata: VideoMetadata,
    fetchedAt: number,
): VideoSnapshot {
    return {
        id: videoId(metadata.identifier),
        type: "bilibili_video",
        bvid: metadata.identifier,
        metadata: {
            url: `https://www.bilibili.com/video/${encodeURIComponent(metadata.identifier)}/`,
            title: metadata.title,
            thumbnailUrl: metadata.thumbnailUrl,
            publishedAt: metadata.publishedAt,
        },
        fetchedAt,
        creators: metadata.creators.map((creator) =>
            bilibiliUp(creator.identifier, creator.name, creator.thumbnailUrl),
        ),
        creatorsComplete: true,
        parts: metadata.parts.map((part) => ({
            identifier: part.identifier,
            title: part.title,
            position: part.page,
            durationSeconds: part.durationSeconds,
        })),
        partsComplete: true,
    };
}
