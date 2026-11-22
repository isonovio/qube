import type { LibraryProvider } from "#src/app/contracts/library-provider.ts";
import { normalizeFeedStatus } from "#integrations/bilibili/data/models/feed.ts";
import { asBilibiliVideoRecord } from "#integrations/bilibili/data/models/video-record.ts";

import { itemView } from "./item-view.ts";

export const bilibiliLibrary: LibraryProvider = {
    id: "bilibili",
    projectItem: (record) => itemView(asBilibiliVideoRecord(record)),
    feedLoadState(record) {
        if (record.identity.integration !== "bilibili") throw new Error("Unsupported saved feed.");
        const cursor = normalizeFeedStatus(record.status).uploads.history;
        return !cursor ? "not_started" : cursor.nextPage === null ? "complete" : "partial";
    },
};
