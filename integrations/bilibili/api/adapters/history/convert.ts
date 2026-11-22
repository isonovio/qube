import type { HistoryRecord } from "#integrations/bilibili/api/endpoints/history.ts";
import { bilibiliUp } from "#integrations/bilibili/data/models/feed.ts";
import type { HistoryVideoUpdate } from "#integrations/bilibili/data/models/history-video-update.ts";
import type { PlaybackUpdate } from "#integrations/bilibili/data/models/playback-update.ts";
import { videoUrl } from "#integrations/bilibili/data/models/video.ts";
import type { VideoSnapshot } from "#integrations/bilibili/data/models/video-snapshot.ts";

export function historySnapshot(record: HistoryRecord, fetchedAt: number): VideoSnapshot {
    return {
        bvid: record.identifier,
        fetchedAt,
        metadata: {
            title: record.title,
            url: videoUrl(record.identifier),
            thumbnailUrl: record.thumbnailUrl ?? null,
            publishedAt: null,
        },
        creators: record.authorId && record.author?.trim() ? [bilibiliUp(record.authorId, record.author, null)] : [],
        creatorsComplete: false,
        parts: [],
        partsComplete: false,
    };
}

export function historyPlayback(record: HistoryRecord): PlaybackUpdate {
    const playback: PlaybackUpdate = { parts: {}, unattributed: null };
    if (record.viewedAt === null) return playback;
    const evidence = {
        viewedAt: record.viewedAt,
        positionSeconds: record.positionSeconds,
        durationSeconds: record.durationSeconds,
        completionReported: record.completionReported,
        completionVerified: false,
        reportedPart: record.part,
    };
    if (record.contentId) playback.parts[record.contentId] = evidence;
    else playback.unattributed = evidence;
    return playback;
}

export function historyVideoUpdate(record: HistoryRecord, fetchedAt: number): HistoryVideoUpdate {
    return { snapshot: historySnapshot(record, fetchedAt), playback: historyPlayback(record) };
}
