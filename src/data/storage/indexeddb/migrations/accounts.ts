import type { IDBPDatabase, IDBPTransaction } from "idb";
import { accountKey } from "../../../models/account.ts";

export async function migrateAccounts(database: IDBPDatabase, transaction: IDBPTransaction<unknown, string[], "versionchange">): Promise<void> {
    const accounts = await transaction.objectStore("accounts").getAll();
    const statuses = await transaction.objectStore("accountStatuses").getAll();
    const byKey = new Map(statuses.map((status) => [accountKey({ integration: status.integration, id: status.accountId }), status]));
    if (byKey.size !== accounts.length) throw new Error("Cannot migrate inconsistent account/status records.");
    for (const account of accounts) {
        if (typeof account.integration !== "string" || !account.integration.trim() || typeof account.accountId !== "string" || !account.accountId.trim()) {
            throw new Error("Cannot migrate invalid account identity.");
        }
        const identity = { integration: account.integration, id: account.accountId };
        const key = accountKey(identity);
        const previous = byKey.get(key);
        if (!previous) throw new Error("Cannot migrate an account without its status.");
        const { integration, accountId, approvedAt, ...status } = previous;
        await transaction.objectStore("accountRecords").put({ identity, metadata: account.metadata, status }, key);
    }
    database.deleteObjectStore("accounts");
    database.deleteObjectStore("accountStatuses");
}
