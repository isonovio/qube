import { bilibiliUp } from "../../../data/models/feed.ts";
import type { VideoSnapshot } from "../../../data/models/video-snapshot.ts";
import { videoKey } from "../../../data/models/video.ts";
import type { VideoMetadata } from "../../endpoints/video.ts";

export function videoSnapshot(metadata: VideoMetadata, fetchedAt: number): VideoSnapshot {
    return {
        id: videoKey(metadata.identifier),
        type: "bilibili_video",
        bvid: metadata.identifier,
        metadata: {
            url: `https://www.bilibili.com/video/${encodeURIComponent(metadata.identifier)}/`,
            title: metadata.title,
            thumbnailUrl: metadata.thumbnailUrl,
            publishedAt: metadata.publishedAt,
        },
        fetchedAt,
        creators: metadata.creators.map((creator) => bilibiliUp(creator.identifier, creator.name, creator.thumbnailUrl)),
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
