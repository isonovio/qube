import type { HistoryRecord } from "../apis/history.ts";
import { reconcileMetadata } from "../models/video-refresh.ts";
import { bilibiliUp } from "../models/feed.ts";
import {
    videoId,
    type BilibiliVideo,
    type BilibiliVideoStatus,
} from "../models/video.ts";

export function historyItem(
    record: HistoryRecord,
    fetchedAt: number,
): BilibiliVideo {
    return reconcileMetadata(null, {
        id: videoId(record.identifier),
        type: "bilibili_video",
        bvid: record.identifier,
        fetchedAt,
        metadata: {
            title: record.title,
            url: `https://www.bilibili.com/video/${encodeURIComponent(record.identifier)}/`,
            thumbnailUrl: record.thumbnailUrl ?? null,
            publishedAt: null,
        },
        creators:
            record.authorId && record.author?.trim()
                ? [bilibiliUp(record.authorId, record.author, null)]
                : [],
        creatorsComplete: false,
        parts: [],
        partsComplete: false,
    });
}

export function historyStatus(record: HistoryRecord): BilibiliVideoStatus {
    const status: BilibiliVideoStatus = {
        itemId: videoId(record.identifier),
        type: "bilibili_video",
        state: "unwatched",
        parts: {},
        knownPartIds: [],
    };
    if (record.viewedAt === null) return status;
    const evidence = {
        viewedAt: record.viewedAt,
        positionSeconds: record.positionSeconds,
        durationSeconds: record.durationSeconds,
        completionReported: record.completionReported,
        completionVerified: false,
        reportedPart: record.part,
    };
    if (record.contentId) {
        status.parts[record.contentId] = {
            latestPlayback: evidence,
            completedAt: null,
            reportedCompletedAt:
                record.completionReported ||
                (record.durationSeconds !== null &&
                    record.durationSeconds > 0 &&
                    record.positionSeconds === record.durationSeconds)
                    ? record.viewedAt
                    : null,
        };
    } else status.unattributedPlayback = evidence;
    return status;
}
