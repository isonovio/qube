import type { BilibiliUpStatus } from "../models/feed.ts";
import { object } from "./object.ts";

export function migrateFeedStatus(value: unknown): BilibiliUpStatus {
    const source = object(value);
    if (source.uploads) return source as BilibiliUpStatus;
    const { videoCursor, videoHeadIds, videosRevision, videosFetchedAt, ...rest } = source;
    return {
        ...rest,
        uploads: {
            revision: videosRevision ?? 0,
            fetchedAt: videosFetchedAt ?? null,
            headIds: videoHeadIds ?? null,
            history: videoCursor ? { ...videoCursor, pageSize: videoCursor.pageSize ?? 30 } : null,
        },
    } as BilibiliUpStatus;
}
