import type { AccountIdentity, AccountRecord } from "../models/account.ts";
import type { Storage, WriteAccess } from "../storage/access.ts";

export async function isKnownAccount(storage: Storage, identity: AccountIdentity): Promise<boolean> {
    return storage.read(async (access) => await access.loadAccountRecord(identity) !== null);
}

export async function approveAccount(storage: Storage, identity: AccountIdentity, name: string | null): Promise<AccountRecord> {
    if (!identity.integration.trim() || !identity.accountId.trim()) throw new Error("Invalid account identity.");
    return storage.write(async (access) => {
        const previous = await access.loadAccountRecord(identity);
        const record: AccountRecord = {
            account: { ...previous?.account, ...identity, metadata: { ...previous?.account.metadata, name } },
            status: previous?.status ?? { ...identity, approvedAt: Date.now(), revision: 0 },
        };
        await access.saveAccountRecord(record);
        return record;
    });
}

export async function writeAccountUpdates<T>(
    storage: Storage,
    identity: AccountIdentity,
    operation: (access: WriteAccess) => Promise<T>,
): Promise<T> {
    return storage.write(async (access) => {
        if (!await access.loadAccountRecord(identity)) throw new Error("Confirm this account before importing its updates.");
        return operation(access);
    });
}
