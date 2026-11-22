import type { LibraryWriter } from "#src/data/library/updates/records.ts";
import { type FeedKey, feedKey } from "#src/data/models/feed.ts";
import type { ItemKey } from "#src/data/models/item.ts";
import type { BilibiliUpStatus } from "#integrations/bilibili/data/models/feed.ts";
import { normalizeFeedStatus } from "#integrations/bilibili/data/models/feed.ts";
import type { FeedVideoBatch } from "#integrations/bilibili/data/models/feed-video-batch.ts";
import { videoKey } from "#integrations/bilibili/data/models/video.ts";

import { writeVideoSnapshot } from "./item.ts";

// Optimistic write: revision is the upload revision the caller read. The stored status, with its new revision, is returned.
export async function applyFeedVideos(
    library: LibraryWriter,
    key: FeedKey,
    revision: number,
    page: FeedVideoBatch,
    refresh?: { headIds: ItemKey[] | null },
): Promise<BilibiliUpStatus> {
    return library.update(async (records) => {
        const stored = await records.feed(key, async (record) => {
            const status = record ? normalizeFeedStatus(record.status) : undefined;
            if (!status?.followed) throw new Error("This feed is no longer followed.");
            if (status.uploads.revision !== revision) throw new Error("Feed videos changed during loading. Try again.");
            const previous = page.page === 1 || refresh ? undefined : status.uploads.history;
            if (!refresh && page.page !== 1 && (!previous || previous.nextPage !== page.page || previous.total !== page.total || previous.pageSize !== page.pageSize)) {
                throw new Error("The upload list changed. Load latest videos to restart pagination.");
            }
            const seenIds = new Set(previous?.seenIds ?? []);
            for (const snapshot of page.videos) {
                if (seenIds.has(videoKey(snapshot.bvid))) throw new Error("The upload list shifted or repeated. Load latest videos to restart pagination.");
                if (!snapshot.creators.some((creator) => feedKey(creator.identity) === key)) throw new Error("Video does not belong to this feed.");
                seenIds.add(videoKey(snapshot.bvid));
            }
            const next: BilibiliUpStatus = {
                ...status,
                uploads: {
                    ...status.uploads,
                    revision: revision + 1,
                    fetchedAt: Date.now(),
                    headIds: refresh ? (refresh.headIds ?? status.uploads.headIds) : page.page === 1 ? page.videos.map((video) => videoKey(video.bvid)) : status.uploads.headIds,
                    history: refresh
                        ? status.uploads.history
                        : { pageSize: page.pageSize, nextPage: page.hasMore ? page.page + 1 : null, total: page.total, seenIds: [...seenIds] },
                },
            };
            return { ...record!, status: next };
        });
        for (const snapshot of page.videos) await writeVideoSnapshot(records, snapshot);
        return normalizeFeedStatus(stored.status);
    });
}
