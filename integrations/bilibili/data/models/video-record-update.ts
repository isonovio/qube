import type { AppFeedRecord } from "../../../../src/data/models/feed.ts";
import type { BilibiliVideoRecord } from "./video-record.ts";

export type VideoRecordUpdate = BilibiliVideoRecord & {
    feeds: Pick<AppFeedRecord, "identity" | "metadata">[];
    fetchedAt: number;
};
