import type { BilibiliCreator } from "./feed.ts";
import type { BilibiliVideoMetadata, PartMetadata } from "./video.ts";

export interface VideoSnapshot {
    bvid: string;
    metadata: Pick<BilibiliVideoMetadata, "url" | "title" | "thumbnailUrl" | "publishedAt">;
    fetchedAt: number;
    creators: BilibiliCreator[];
    creatorsComplete: boolean;
    parts: PartMetadata[];
    partsComplete: boolean;
    activityAt?: number;
}
