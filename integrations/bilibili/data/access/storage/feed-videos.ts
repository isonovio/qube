import { createUploadsStatus } from "../../models/feed.ts";
import type { Storage } from "../../../../../src/data/library/access.ts";
import { bilibiliUp, type BilibiliUpStatus } from "../../models/feed.ts";
import { applyFeedVideos } from "../../updates/feed-video.ts";
import type { FeedVideosAccess } from "../feed-videos.ts";

export function feedVideosAccess(storage: Storage): FeedVideosAccess {
    return {
        async loadFeed(feedId) {
            return storage.read(async (access) => {
                const record = await access.loadFeed(feedId);
                if (!record || record.identity.integration !== "bilibili") return null;
                return {
                    feed: bilibiliUp(record.identity.id, record.metadata.name, record.metadata.thumbnailUrl),
                    status: { ...record.status, uploads: (record.status as Partial<BilibiliUpStatus>).uploads ?? createUploadsStatus() },
                };
            });
        },
        applyPage: (feedId, revision, page, refresh) => applyFeedVideos(storage, feedId, revision, page, refresh),
    };
}
