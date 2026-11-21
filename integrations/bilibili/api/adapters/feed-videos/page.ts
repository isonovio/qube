import type { FeedVideoBatch } from "../../../data/models/feed-video-batch.ts";
import type { BilibiliCreator } from "../../../data/models/feed.ts";
import { videoKey } from "../../../data/models/video.ts";
import { fetchFeedUploads, type FeedUploadPage } from "../../endpoints/feed-videos.ts";
import { fetchWbiKeys } from "../../transport/wbi.ts";

export function feedVideoPage(page: FeedUploadPage, feed: BilibiliCreator, fetchedAt: number): FeedVideoBatch {
    return {
        ...page,
        videos: page.videos.map((video) => ({
            id: videoKey(video.bvid),
            type: "bilibili_video",
            bvid: video.bvid,
            fetchedAt,
            metadata: {
                url: `https://www.bilibili.com/video/${video.bvid}/`,
                title: video.title,
                thumbnailUrl: video.thumbnailUrl,
                publishedAt: video.publishedAt,
            },
            creators: [feed],
            creatorsComplete: false,
            parts: [],
            partsComplete: false,
        })),
    };
}

export async function fetchFeedVideos(feed: BilibiliCreator, page: number, pageSize: number = 50, signingKeys?: string): Promise<FeedVideoBatch> {
    const keys = signingKeys ?? (await fetchWbiKeys());
    const fetchedAt = Date.now();
    return feedVideoPage(await fetchFeedUploads(feed.identity.id, page, pageSize, keys), feed, fetchedAt);
}

export function createFeedVideoLoader(): typeof fetchFeedVideos {
    let keys: Promise<string> | undefined;
    return async (feed, page, pageSize = 50) => {
        keys ??= fetchWbiKeys();
        return fetchFeedVideos(feed, page, pageSize, await keys);
    };
}
