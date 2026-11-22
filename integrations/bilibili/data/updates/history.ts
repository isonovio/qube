import type { LibraryWriter } from "#src/data/library/updates/records.ts";
import type { AccountIdentity } from "#src/data/models/account.ts";
import type { BilibiliAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import type { HistoryVideoUpdate } from "#integrations/bilibili/data/models/history-video-update.ts";
import { videoKey } from "#integrations/bilibili/data/models/video.ts";
import { reconcileHistoryVideo } from "#integrations/bilibili/data/reconciliation/video/history.ts";

import { applyAccountUpdate } from "./account.ts";

export async function applyVideoUpdates(library: LibraryWriter, identity: AccountIdentity, status: BilibiliAccountStatus, updates: HistoryVideoUpdate[]): Promise<void> {
    await applyAccountUpdate(library, identity, status, "Account status was updated in another tab. Resume or load recent history again.", async (records) => {
        for (const update of updates) {
            let created = false;
            const record = await records.item(videoKey(update.snapshot.bvid), (stored) => {
                created = !stored;
                return reconcileHistoryVideo(stored, update);
            });
            if (created) {
                for (const feed of record.metadata.creators) await records.feedMetadata(feed, record.metadata.observation.fetchedAt, true);
            }
        }
    });
}
