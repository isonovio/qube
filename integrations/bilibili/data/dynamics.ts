import type { AccountIdentity } from "../../../src/data/models/account.ts";
import { accountStatus } from "../models/account.ts";
import type { Storage } from "../../../src/data/library/access.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import type { VideoSnapshot } from "../models/video-refresh.ts";
import type { DynamicsAccess } from "../adapters/dynamics.ts";
import { writeAccountUpdates } from "../../../src/data/library/updates/account.ts";
import { loadBilibiliAccountStatus } from "./source.ts";
import { reconcileVideoSnapshot } from "./item.ts";
import { saveItemWithAccess } from "../../../src/data/library/updates/item.ts";

export async function applyDynamics(storage: Storage, identity: AccountIdentity, status: BilibiliAccountStatus, videos: VideoSnapshot[]): Promise<void> {
    if (identity.integration !== "bilibili") throw new Error("Unsupported account integration.");
    await writeAccountUpdates(storage, identity, async (access) => {
        const record = await access.loadAccountRecord(identity);
        if (!record || accountStatus(record.status).revision + 1 !== status.revision) throw new Error("Account data changed during dynamics refresh. Retry refresh.");
        for (const snapshot of videos) {
            await saveItemWithAccess(access, snapshot.id, (item, itemStatus) => reconcileVideoSnapshot(item, itemStatus, snapshot));
        }
        await access.saveAccountRecord({
            ...record,
            status: {
                ...record.status,
                ...status,
            },
        });
    });
}

export function dynamicsAccess(storage: Storage): DynamicsAccess {
    return {
        loadAccountStatus: (account) => loadBilibiliAccountStatus(storage, account.id),
        applyUpdates: (identity, status, videos) => applyDynamics(storage, identity, status, videos),
    };
}
