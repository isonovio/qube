import type { LibraryWriter, RecordUpdates } from "#src/data/library/updates/records.ts";
import type { AccountKey, AppAccountRecord } from "#src/data/models/account.ts";
import { type BilibiliAccountStatus, normalizeAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import { isBilibili } from "#integrations/bilibili/data/models/integration.ts";

// Optimistic write. status carries the revision it was derived from; a different stored revision is a conflict.
// The stored revision is incremented and the stored status returned, so a caller can continue from it.
export async function applyAccountUpdate(
    library: LibraryWriter,
    key: AccountKey,
    status: BilibiliAccountStatus,
    conflictMessage: string,
    update: (records: RecordUpdates, account: AppAccountRecord) => Promise<void>,
): Promise<BilibiliAccountStatus> {
    return library.update(async (records) => {
        const stored = await records.account(key, async (account) => {
            if (!account) throw new Error("Confirm this account before importing its updates.");
            if (!isBilibili(account.identity)) throw new Error("Unsupported account integration.");
            if (normalizeAccountStatus(account.status).revision !== status.revision) throw new Error(conflictMessage);
            await update(records, account);
            return { ...account, status: { ...account.status, ...status, revision: status.revision + 1 } };
        });
        return normalizeAccountStatus(stored.status);
    });
}
