import type { Storage } from "../../../src/data/storage/access.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { VideoSnapshot } from "../models/video-refresh.ts";
import type { DynamicsAccess } from "../adapters/dynamics.ts";
import { writeAccountUpdates } from "../../../src/data/updates/account.ts";
import { loadBilibiliAccountStatus } from "./source.ts";
import { reconcileVideoSnapshot } from "./item.ts";
import { saveItemWithAccess } from "../../../src/data/updates/item.ts";

export async function applyDynamics(
    storage: Storage,
    status: BilibiliAccountStatus,
    videos: VideoSnapshot[],
): Promise<void> {
    await writeAccountUpdates(storage, status, async (access) => {
        const record = await access.loadAccountRecord(status);
        if (!record || record.status.revision + 1 !== status.revision)
            throw new Error(
                "Account data changed during dynamics refresh. Retry refresh.",
            );
        for (const snapshot of videos) {
            await saveItemWithAccess(access, snapshot.id, (item, itemStatus) =>
                reconcileVideoSnapshot(item, itemStatus, snapshot),
            );
        }
        await access.saveAccountRecord({
            account: record.account,
            status: {
                ...record.status,
                ...status,
                approvedAt: record.status.approvedAt,
            },
        });
    });
}

export function dynamicsAccess(storage: Storage): DynamicsAccess {
    return {
        loadAccountStatus: (account) =>
            loadBilibiliAccountStatus(storage, account.id),
        applyUpdates: (status, videos) =>
            applyDynamics(storage, status, videos),
    };
}
