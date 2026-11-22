import type { LibraryWriter, RecordUpdates } from "#src/data/library/updates/records.ts";
import type { AccountKey, AppAccountRecord } from "#src/data/models/account.ts";
import { type BilibiliAccountStatus, normalizeAccountStatus } from "#integrations/bilibili/data/models/account.ts";

export async function applyAccountUpdate(
    library: LibraryWriter,
    key: AccountKey,
    status: BilibiliAccountStatus,
    conflictMessage: string,
    update: (records: RecordUpdates, account: AppAccountRecord) => Promise<void>,
): Promise<void> {
    await library.update(async (records) => {
        await records.account(key, async (account) => {
            if (!account) throw new Error("Confirm this account before importing its updates.");
            if (account.identity.integration !== "bilibili") throw new Error("Unsupported account integration.");
            if (normalizeAccountStatus(account.status).revision + 1 !== status.revision) throw new Error(conflictMessage);
            await update(records, account);
            return { ...account, status: { ...account.status, ...status } };
        });
    });
}
