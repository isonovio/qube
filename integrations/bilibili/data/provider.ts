import { itemView } from "./item-view.ts";
import type { DataProvider } from "../../../src/data/models/provider.ts";
import type { ItemRecord } from "../../../src/data/storage/access.ts";
import type { AppItemRecord as RecordOf } from "../../../src/data/models/item.ts";
import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "../models/video.ts";
import type { BilibiliUp, BilibiliUpStatus } from "../models/feed.ts";

export type AppItemRecord = RecordOf<BilibiliVideoMetadata, BilibiliVideoStatus>;

export function bilibiliRecord(record: ItemRecord): AppItemRecord {
    if (record.identity.integration !== "bilibili" || !Array.isArray((record.status as BilibiliVideoStatus).knownPartIds)) {
        throw new Error("Unsupported saved video or status.");
    }
    return record as AppItemRecord;
}

export const bilibiliData: DataProvider = {
    id: "bilibili",
    item: (record) => itemView(bilibiliRecord(record)),
    acceptsFeed: (record) => "type" in record.data && record.data.type === "bilibili_up",
    projectFeed(record, status) {
        if (!("type" in record.data) || record.data.type !== "bilibili_up") throw new Error("Unsupported saved feed.");
        const cursor = (status as BilibiliUpStatus).videoCursor;
        return {
            feed: record.data as BilibiliUp,
            preferences: status,
            history: !cursor ? "not_started" : cursor.nextPage === null ? "complete" : "partial",
        };
    },
};
