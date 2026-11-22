import type { LibraryWriter } from "../../../../src/data/library/updates/records.ts";
import type { AccountIdentity } from "../../../../src/data/models/account.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { VideoSnapshot } from "../models/video-snapshot.ts";
import { reconcileVideoSnapshot } from "../reconciliation/video/snapshot.ts";
import { applyAccountUpdate } from "./account.ts";

export async function applyDynamics(library: LibraryWriter, identity: AccountIdentity, status: BilibiliAccountStatus, videos: VideoSnapshot[]): Promise<void> {
    await applyAccountUpdate(library, identity, status, "Account data changed during dynamics refresh. Retry refresh.", async (records) => {
        for (const snapshot of videos) {
            await records.itemMetadata(snapshot.id, (item, itemStatus) => reconcileVideoSnapshot(item, itemStatus, snapshot));
        }
    });
}
