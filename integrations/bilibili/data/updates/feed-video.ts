import { createUploadsStatus } from "../models/feed.ts";
import { feedKey } from "../../../../src/data/models/feed.ts";
import type { LibraryWriter } from "../../../../src/data/library/updates/records.ts";
import type { FeedVideoBatch } from "../models/feed-video-batch.ts";
import type { BilibiliUpStatus } from "../models/feed.ts";
import { reconcileVideoSnapshot } from "../reconciliation/video/snapshot.ts";

export async function applyFeedVideos(library: LibraryWriter, feedId: string, revision: number, page: FeedVideoBatch, refresh?: { headIds: string[] | null }): Promise<void> {
    await library.update(async (records) => {
        await records.feed(feedId, async (record) => {
            const status = record ? { ...record.status, uploads: (record.status as Partial<BilibiliUpStatus>).uploads ?? createUploadsStatus() } : undefined;
            if (!status?.followed) throw new Error("This feed is no longer followed.");
            if ((status.uploads.revision ?? 0) !== revision) throw new Error("Feed videos changed during loading. Try again.");
            const previous = page.page === 1 || refresh ? undefined : status.uploads.history;
            if (
                !refresh &&
                page.page !== 1 &&
                (!previous || previous.nextPage !== page.page || previous.total !== page.total || (previous.pageSize ?? 30) !== (page.pageSize ?? 30))
            ) {
                throw new Error("The upload list changed. Load latest videos to restart pagination.");
            }
            const seenIds = new Set(previous?.seenIds ?? []);
            for (const snapshot of page.videos) {
                if (seenIds.has(snapshot.id)) throw new Error("The upload list shifted or repeated. Load latest videos to restart pagination.");
                if (!snapshot.creators.some((creator) => feedKey(creator.identity) === feedId)) throw new Error("Video does not belong to this feed.");
                seenIds.add(snapshot.id);
            }
            const next: BilibiliUpStatus = {
                ...status,
                uploads: {
                    ...status.uploads,
                    revision: revision + 1,
                    fetchedAt: Date.now(),
                    headIds: refresh ? (refresh.headIds ?? status.uploads.headIds) : page.page === 1 ? page.videos.map((video) => video.id) : status.uploads.headIds,
                    history: refresh
                        ? status.uploads.history
                        : { pageSize: page.pageSize ?? 30, nextPage: page.hasMore ? page.page + 1 : null, total: page.total, seenIds: [...seenIds] },
                },
            };
            return { ...record!, status: next };
        });
        for (const snapshot of page.videos) await records.itemMetadata(snapshot.id, (item, itemStatus) => reconcileVideoSnapshot(item, itemStatus, snapshot));
    });
}
