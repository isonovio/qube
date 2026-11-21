import type { BilibiliUp } from "./feed.ts";
import type { BilibiliVideoMetadata, PartMetadata } from "./video.ts";

export interface VideoSnapshot {
    id: string;
    type: "bilibili_video";
    bvid: string;
    metadata: Pick<BilibiliVideoMetadata, "url" | "title" | "thumbnailUrl" | "publishedAt">;
    fetchedAt: number;
    creators: BilibiliUp[];
    creatorsComplete: boolean;
    parts: PartMetadata[];
    partsComplete: boolean;
    activityAt?: number;
}
