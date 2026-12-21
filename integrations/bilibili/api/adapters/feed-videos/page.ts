import { type FeedUploadPage, fetchFeedUploads } from "#integrations/bilibili/api/endpoints/feed-videos.ts";
import { fetchWbiKeys } from "#integrations/bilibili/api/transport/wbi.ts";
import { type BilibiliCreator, creatorOf } from "#integrations/bilibili/data/models/feed.ts";
import type { FeedVideoBatch } from "#integrations/bilibili/data/models/feed-video-batch.ts";
import { videoUrl } from "#integrations/bilibili/data/models/video.ts";

export function feedVideoPage(page: FeedUploadPage, feed: BilibiliCreator, fetchedAt: number): FeedVideoBatch {
    return {
        ...page,
        videos: page.videos.map((video) => ({
            bvid: video.bvid,
            fetchedAt,
            metadata: {
                url: videoUrl(video.bvid),
                title: video.title,
                thumbnailUrl: video.thumbnailUrl,
                publishedAt: video.publishedAt,
            },
            creators: [creatorOf(feed)],
            creatorsComplete: false,
            parts: [],
            partsComplete: false,
        })),
    };
}

export async function fetchFeedVideos(feed: BilibiliCreator, page: number, pageSize: number, signingKeys?: string): Promise<FeedVideoBatch> {
    const keys = signingKeys ?? (await fetchWbiKeys());
    const fetchedAt = Date.now();
    return feedVideoPage(await fetchFeedUploads(feed.identity.id, page, pageSize, keys), feed, fetchedAt);
}

export function createFeedVideoLoader(): typeof fetchFeedVideos {
    let keys: Promise<string> | undefined;
    return async (feed, page, pageSize) => {
        keys ??= fetchWbiKeys();
        return fetchFeedVideos(feed, page, pageSize, await keys);
    };
}
