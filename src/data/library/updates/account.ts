import type { AccountIdentity, AppAccountRecord } from "../../models/account.ts";
import type { Storage, WriteAccess } from "../../storage/access.ts";

export async function approveAccount(storage: Storage, identity: AccountIdentity, name: string | null): Promise<AppAccountRecord> {
    if (!identity.integration.trim() || !identity.id.trim()) throw new Error("Invalid account identity.");
    return storage.write(async (access) => {
        const previous = await access.loadAccountRecord(identity);
        const record: AppAccountRecord = {
            identity,
            metadata: { ...previous?.metadata, name },
            status: previous?.status ?? {},
        };
        await access.saveAccountRecord(record);
        return record;
    });
}

export async function writeAccountUpdates<T>(storage: Storage, identity: AccountIdentity, operation: (access: WriteAccess) => Promise<T>): Promise<T> {
    return storage.write(async (access) => {
        if (!(await access.loadAccountRecord(identity))) throw new Error("Confirm this account before importing its updates.");
        return operation(access);
    });
}
