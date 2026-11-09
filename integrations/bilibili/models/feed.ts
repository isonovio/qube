import type { Feed, FeedMetadata } from "../../../src/models/feed.ts";

export interface BilibiliUp extends Feed {
    type: "bilibili_up";
    metadata: FeedMetadata;
    mid: string;
}

export function bilibiliUp(mid: string, name: string, thumbnailUrl: string | null = null): BilibiliUp {
    return {
        id: `bilibili:up:${encodeURIComponent(mid)}`,
        type: "bilibili_up",
        mid,
        metadata: { url: `https://space.bilibili.com/${encodeURIComponent(mid)}`, name, thumbnailUrl },
    };
}
