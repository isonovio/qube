import type { FeedVideosAccess } from "../adapters/feed-videos.ts";
import type { BilibiliUp } from "../models/feed.ts";
import type { Storage } from "../../../src/data/storage/access.ts";
import type { BilibiliUpStatus } from "../models/feed.ts";
import type { FeedVideoPage } from "../adapters/feed-video-page.ts";
import { reconcileVideoSnapshot } from "./item.ts";
import { saveItemWithAccess } from "../../../src/data/updates/item.ts";

export async function applyFeedVideos(
    storage: Storage,
    feedId: string,
    revision: number,
    page: FeedVideoPage,
    refresh?: { headIds: string[] | null },
): Promise<void> {
    await storage.write(async (access) => {
        const status = (await access.loadFeedPreferences(
            feedId,
        )) as BilibiliUpStatus | null;
        if (!status?.followed)
            throw new Error("This feed is no longer followed.");
        if ((status.videosRevision ?? 0) !== revision)
            throw new Error("Feed videos changed during loading. Try again.");
        const previous =
            page.page === 1 || refresh ? undefined : status.videoCursor;
        if (
            !refresh &&
            page.page !== 1 &&
            (!previous ||
                previous.nextPage !== page.page ||
                previous.total !== page.total ||
                (previous.pageSize ?? 30) !== (page.pageSize ?? 30))
        ) {
            throw new Error(
                "The upload list changed. Load latest videos to restart pagination.",
            );
        }
        const seenIds = new Set(previous?.seenIds ?? []);
        for (const snapshot of page.videos) {
            if (seenIds.has(snapshot.id))
                throw new Error(
                    "The upload list shifted or repeated. Load latest videos to restart pagination.",
                );
            if (!snapshot.creators.some((creator) => creator.id === feedId))
                throw new Error("Video does not belong to this feed.");
            seenIds.add(snapshot.id);
            await saveItemWithAccess(access, snapshot.id, (item, itemStatus) =>
                reconcileVideoSnapshot(item, itemStatus, snapshot),
            );
        }
        const next: BilibiliUpStatus = {
            ...status,
            videosRevision: revision + 1,
            videosFetchedAt: Date.now(),
            ...(refresh
                ? { videoHeadIds: refresh.headIds ?? status.videoHeadIds }
                : {
                      videoCursor: {
                          pageSize: page.pageSize ?? 30,
                          nextPage: page.hasMore ? page.page + 1 : null,
                          total: page.total,
                          seenIds: [...seenIds],
                      },
                      videoHeadIds:
                          page.page === 1
                              ? page.videos.map((video) => video.id)
                              : status.videoHeadIds,
                  }),
        };
        await access.saveFeedPreferences(next);
    });
}

export function feedVideosAccess(storage: Storage): FeedVideosAccess {
    return {
        async loadFeed(feedId) {
            return storage.read(async (access) => {
                const record = await access.loadFeed(feedId);
                const status = (await access.loadFeedPreferences(
                    feedId,
                )) as BilibiliUpStatus | null;
                if (
                    !record ||
                    !("type" in record.data) ||
                    record.data.type !== "bilibili_up"
                )
                    return null;
                return { feed: record.data as BilibiliUp, status };
            });
        },
        applyPage: (feedId, revision, page, refresh) =>
            applyFeedVideos(storage, feedId, revision, page, refresh),
    };
}
