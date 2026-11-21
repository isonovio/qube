import type { Storage, WriteAccess } from "../../../../src/data/library/access.ts";
import { writeAccountUpdates } from "../../../../src/data/library/updates/account.ts";
import type { AccountIdentity, AppAccountRecord } from "../../../../src/data/models/account.ts";
import { normalizeAccountStatus, type BilibiliAccountStatus } from "../models/account.ts";

export async function applyAccountUpdate(
    storage: Storage,
    identity: AccountIdentity,
    status: BilibiliAccountStatus,
    conflictMessage: string,
    update: (access: WriteAccess, account: AppAccountRecord) => Promise<void>,
): Promise<void> {
    if (identity.integration !== "bilibili") throw new Error("Unsupported account integration.");
    await writeAccountUpdates(storage, identity, async (access) => {
        const account = await access.loadAccountRecord(identity);
        if (!account || normalizeAccountStatus(account.status).revision + 1 !== status.revision) throw new Error(conflictMessage);
        await update(access, account);
        await access.saveAccountRecord({ ...account, status: { ...account.status, ...status } });
    });
}
