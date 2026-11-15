import type { DataProvider } from "../../../src/data/models/provider.ts";
import type { ItemRecord } from "../../../src/data/storage/access.ts";
import type { BilibiliVideo, BilibiliVideoStatus } from "../models/video.ts";
import type { BilibiliUp, BilibiliUpStatus } from "../models/feed.ts";
import { videoProgress, formatDuration } from "../models/video-progress.ts";

export function bilibiliRecord(record: ItemRecord): {
    item: BilibiliVideo;
    status: BilibiliVideoStatus;
} {
    if (
        !("type" in record.item) ||
        record.item.type !== "bilibili_video" ||
        !("type" in record.status) ||
        record.status.type !== "bilibili_video" ||
        record.item.id !== record.status.itemId
    )
        throw new Error("Unsupported saved video or status.");
    return record as { item: BilibiliVideo; status: BilibiliVideoStatus };
}

export const bilibiliData: DataProvider = {
    id: "bilibili",
    acceptsItem: (record) =>
        "type" in record.item && record.item.type === "bilibili_video",
    acceptsFeed: (record) =>
        "type" in record.data && record.data.type === "bilibili_up",
    projectItem(record) {
        const { item, status } = bilibiliRecord(record);
        const times = [
            item.metadata.publishedAt ?? item.activityAt ?? null,
            ...item.parts.map((part) => part.contentChangedAt),
        ].filter((time): time is number => time !== null);
        const progress = videoProgress(item, status);
        const weighted = progress.segments.every(
            (segment) => segment.total !== null,
        );
        return {
            item,
            status,
            summary: {
                feeds: item.creators.map((feed) => ({
                    id: feed.id,
                    name: feed.metadata.name,
                })),
                sortTime: times.length ? Math.max(...times) : null,
                timeLabel:
                    item.metadata.publishedAt === null &&
                    item.activityAt !== undefined
                        ? "Posted "
                        : "",
                playback: {
                    text: `${!progress.completeInventory && progress.segments.length ? "Known parts · " : ""}${formatDuration(progress.watched)} / ${formatDuration(progress.total)}`,
                    segments: progress.segments.map((segment) => ({
                        id: segment.id,
                        label: segment.label,
                        weight: weighted ? segment.total! : 1,
                        fraction: segment.fraction,
                        text:
                            segment.fraction === null
                                ? "Progress unknown"
                                : `${formatDuration(segment.watched)} / ${formatDuration(segment.total)} recorded`,
                    })),
                },
            },
        };
    },
    projectFeed(record, status) {
        if (!("type" in record.data) || record.data.type !== "bilibili_up")
            throw new Error("Unsupported saved feed.");
        const cursor = (status as BilibiliUpStatus).videoCursor;
        return {
            feed: record.data as BilibiliUp,
            preferences: status,
            history: !cursor
                ? "not_started"
                : cursor.nextPage === null
                  ? "complete"
                  : "partial",
        };
    },
};
