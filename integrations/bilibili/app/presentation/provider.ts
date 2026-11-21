import { createUploadsStatus } from "../../data/models/feed.ts";
import type { LibraryProvider } from "../../../../src/app/contracts/library-provider.ts";
import type { BilibiliUpStatus } from "../../data/models/feed.ts";
import { asBilibiliVideoRecord } from "../../data/models/video-record.ts";
import { itemView } from "./item-view.ts";

export const bilibiliLibrary: LibraryProvider = {
    id: "bilibili",
    projectItem: (record) => itemView(asBilibiliVideoRecord(record)),
    projectFeed(record) {
        if (record.identity.integration !== "bilibili") throw new Error("Unsupported saved feed.");
        const cursor = ((record.status as Partial<BilibiliUpStatus>).uploads ?? createUploadsStatus()).history;
        return {
            identity: record.identity,
            metadata: record.metadata,
            status: { ...record.status, itemsLoadState: !cursor ? "not_started" : cursor.nextPage === null ? "complete" : "partial" },
        };
    },
};
