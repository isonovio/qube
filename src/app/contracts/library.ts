import type { AppItemRecord } from "../../data/models/item.ts";
import type { AppFeedRecord, FeedMetadata, FeedStatus } from "../../data/models/feed.ts";

export interface FeedStatusView extends FeedStatus {
    itemsLoadState: "unsupported" | "not_started" | "partial" | "complete";
}

export type FeedView = AppFeedRecord<FeedMetadata, FeedStatusView>;

export interface ItemView extends AppItemRecord {
    feeds: { id: string; name: string }[];
    sortTime: number | null;
    // Whole-item duration; null when the integration cannot establish it.
    duration(): number | null;
}
