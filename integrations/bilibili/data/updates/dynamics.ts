import type { Storage } from "../../../../src/data/library/access.ts";
import { saveItemWithAccess } from "../../../../src/data/library/updates/item.ts";
import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { VideoSnapshot } from "../models/video-snapshot.ts";
import { reconcileVideoSnapshot } from "../reconciliation/video/snapshot.ts";
import { applyAccountUpdate } from "./account.ts";

export async function applyDynamics(storage: Storage, identity: AccountIdentity, status: BilibiliAccountStatus, videos: VideoSnapshot[]): Promise<void> {
    await applyAccountUpdate(storage, identity, status, "Account data changed during dynamics refresh. Retry refresh.", async (access) => {
        for (const snapshot of videos) {
            await saveItemWithAccess(access, snapshot.id, (item, itemStatus) => reconcileVideoSnapshot(item, itemStatus, snapshot));
        }
    });
}
