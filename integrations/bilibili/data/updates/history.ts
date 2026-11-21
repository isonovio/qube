import { feedKey } from "../../../../src/data/models/feed.ts";
import type { Storage } from "../../../../src/data/library/access.ts";
import { saveFeedMetadata } from "../../../../src/data/library/updates/feed.ts";
import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import { upFeed } from "../models/feed.ts";
import type { HistoryVideoUpdate } from "../models/history-video-update.ts";
import { reconcileHistoryVideo } from "../reconciliation/video/history.ts";
import { applyAccountUpdate } from "./account.ts";

export async function applyVideoUpdates(storage: Storage, identity: AccountIdentity, status: BilibiliAccountStatus, updates: HistoryVideoUpdate[]): Promise<void> {
    await applyAccountUpdate(storage, identity, status, "Account status was updated in another tab. Resume or load recent history again.", async (access) => {
        for (const update of updates) {
            const stored = await access.loadItemRecord(update.snapshot.id);
            const record = reconcileHistoryVideo(stored, update);
            await access.saveItemRecord(record);
            const item = record.metadata;
            if (!stored) {
                for (const feed of item.creators) {
                    if (!(await access.loadFeed(feedKey(feed.identity)))) await saveFeedMetadata(access, upFeed(feed), item.observation.fetchedAt);
                }
            }
        }
    });
}
