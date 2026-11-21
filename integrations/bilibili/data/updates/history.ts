import type { Storage } from "../../../../src/data/library/access.ts";
import { saveFeedMetadata } from "../../../../src/data/library/updates/feed.ts";
import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import { itemKey } from "../../../../src/data/models/item.ts";
import type { HistoryAccess, VideoUpdate } from "../access/history.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import { upFeed } from "../models/feed.ts";
import type { BilibiliVideoStatus } from "../models/video.ts";
import { reconcileVideoStatus } from "../reconciliation/video/status.ts";
import { applyAccountUpdate, loadBilibiliAccountStatus } from "./account.ts";
import { asBilibiliVideoRecord } from "../models/video-record.ts";

export async function applyVideoUpdates(storage: Storage, identity: AccountIdentity, status: BilibiliAccountStatus, updates: VideoUpdate[]): Promise<void> {
    await applyAccountUpdate(storage, identity, status, "Account status was updated in another tab. Resume or load recent history again.", async (access) => {
        for (const update of updates) {
            const stored = await access.loadItemRecord(itemKey(update.identity));
            const previousItem = stored ? asBilibiliVideoRecord(stored).metadata : undefined;
            const item = previousItem ? { ...previousItem, thumbnailUrl: previousItem.thumbnailUrl ?? update.metadata.thumbnailUrl } : update.metadata;
            const previous: BilibiliVideoStatus = stored
                ? (stored.status as BilibiliVideoStatus)
                : {
                      state: "unwatched",
                      parts: {},
                      knownPartIds: [],
                  };
            await access.saveItemRecord({
                identity: update.identity,
                metadata: item,
                status: reconcileVideoStatus(previous, update.status, item),
            });
            if (!stored) {
                for (const feed of item.creators) {
                    if (!(await access.loadFeed(feed.id))) await saveFeedMetadata(access, upFeed(feed), item.metadataFetchedAt);
                }
            }
        }
    });
}

export function historyAccess(storage: Storage): HistoryAccess {
    return {
        loadAccountStatus: (session) => loadBilibiliAccountStatus(storage, session.id),
        applyUpdates: (identity, status, updates) => applyVideoUpdates(storage, identity, status, updates),
    };
}
