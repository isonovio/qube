import { bilibiliUp } from "../../../data/models/feed.ts";
import type { HistoryVideoUpdate } from "../../../data/models/history-video-update.ts";
import type { VideoSnapshot } from "../../../data/models/video-snapshot.ts";
import { videoKey, type BilibiliVideoStatus } from "../../../data/models/video.ts";
import type { HistoryRecord } from "../../endpoints/history.ts";

export function historySnapshot(record: HistoryRecord, fetchedAt: number): VideoSnapshot {
    return {
        id: videoKey(record.identifier),
        type: "bilibili_video",
        bvid: record.identifier,
        fetchedAt,
        metadata: {
            title: record.title,
            url: `https://www.bilibili.com/video/${encodeURIComponent(record.identifier)}/`,
            thumbnailUrl: record.thumbnailUrl ?? null,
            publishedAt: null,
        },
        creators: record.authorId && record.author?.trim() ? [bilibiliUp(record.authorId, record.author, null)] : [],
        creatorsComplete: false,
        parts: [],
        partsComplete: false,
    };
}

export function historyStatus(record: HistoryRecord): BilibiliVideoStatus {
    const status: BilibiliVideoStatus = {
        state: "unwatched",
        playback: { parts: {}, unattributed: null },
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
        status.playback.parts[record.contentId] = {
            latestPlayback: evidence,
            completedAt: null,
            reportedCompletedAt:
                record.completionReported || (record.durationSeconds !== null && record.durationSeconds > 0 && record.positionSeconds === record.durationSeconds)
                    ? record.viewedAt
                    : null,
        };
    } else status.playback.unattributed = evidence;
    return status;
}

export function historyVideoUpdate(record: HistoryRecord, fetchedAt: number): HistoryVideoUpdate {
    return { snapshot: historySnapshot(record, fetchedAt), status: historyStatus(record) };
}
