import type { Storage } from "../storage/access.ts";
import type { HistoryBackup } from "../../integrations/bilibili/history-backup.ts";
import { historyItem, historyStatus } from "../../integrations/bilibili/api/history-update.ts";
import { applyVideoUpdatesWithAccess } from "./source-operations.ts";

export async function importHistoryBackup(storage: Storage, accountId: string, backup: HistoryBackup): Promise<void> {
    if (!/^[1-9]\d*$/.test(accountId)) throw new Error("Enter the Bilibili UID of the account this backup belongs to.");
    if (!backup.records.length) throw new Error("This backup has no valid video history to import.");
    const identity = { integration: "bilibili", accountId };
    const updates = backup.records.map((record) => ({
        item: historyItem(record, record.viewedAt!), status: historyStatus(record),
    }));
    await storage.write(async (access) => {
        const account = await access.loadAccountRecord(identity);
        if (!account) await access.saveAccountRecord({
            account: { ...identity, metadata: { name: null } },
            status: { ...identity, approvedAt: Date.now(), revision: 0 },
        });
        await applyVideoUpdatesWithAccess(access, updates, true);
    });
}
