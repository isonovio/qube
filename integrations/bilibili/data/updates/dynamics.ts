import type { LibraryWriter } from "#src/data/library/updates/records.ts";
import type { AccountKey } from "#src/data/models/account.ts";
import type { BilibiliAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import type { VideoSnapshot } from "#integrations/bilibili/data/models/video-snapshot.ts";

import { applyAccountUpdate } from "./account.ts";
import { writeVideoSnapshot } from "./item.ts";

export async function applyDynamics(library: LibraryWriter, key: AccountKey, status: BilibiliAccountStatus, videos: VideoSnapshot[]): Promise<BilibiliAccountStatus> {
    return applyAccountUpdate(library, key, status, "Account data changed during dynamics refresh. Retry refresh.", async (records) => {
        for (const snapshot of videos) {
            await writeVideoSnapshot(records, snapshot);
        }
    });
}
