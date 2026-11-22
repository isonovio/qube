import type { LibraryProvider } from "#src/app/contracts/integration.ts";
import { normalizeFeedStatus } from "#integrations/bilibili/data/models/feed.ts";
import { integrationId, isBilibili } from "#integrations/bilibili/data/models/integration.ts";
import { asBilibiliVideoRecord } from "#integrations/bilibili/data/models/video-record.ts";

import { itemView } from "./item-view.ts";

export const bilibiliLibrary: LibraryProvider = {
    id: integrationId,
    projectItem: (record) => itemView(asBilibiliVideoRecord(record)),
    feedLoadState(record) {
        if (!isBilibili(record.identity)) throw new Error("Unsupported saved feed.");
        const cursor = normalizeFeedStatus(record.status).uploads.history;
        return !cursor ? "not_started" : cursor.nextPage === null ? "complete" : "partial";
    },
};
