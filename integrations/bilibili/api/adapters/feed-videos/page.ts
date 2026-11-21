import { fetchFeedUploads, type FeedUploadPage } from "../../endpoints/feed-videos.ts";
import { fetchWbiKeys } from "../../transport/wbi.ts";
import type { FeedVideoPage } from "../../../data/access/feed-videos.ts";
import type { BilibiliUp } from "../../../data/models/feed.ts";
import { videoKey } from "../../../data/models/video.ts";

export function feedVideoPage(page: FeedUploadPage, feed: BilibiliUp, fetchedAt: number): FeedVideoPage {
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

export async function fetchFeedVideos(feed: BilibiliUp, page: number, pageSize: number = 50, signingKeys?: string): Promise<FeedVideoPage> {
    const keys = signingKeys ?? (await fetchWbiKeys());
    const fetchedAt = Date.now();
    return feedVideoPage(await fetchFeedUploads(feed.mid, page, pageSize, keys), feed, fetchedAt);
}

export function createFeedVideoLoader(): typeof fetchFeedVideos {
    let keys: Promise<string> | undefined;
    return async (feed, page, pageSize = 50) => {
        keys ??= fetchWbiKeys();
        return fetchFeedVideos(feed, page, pageSize, await keys);
    };
}
