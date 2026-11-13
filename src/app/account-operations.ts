import type { AccountIdentity, KnownAccount } from "../models/account.ts";
import type { Storage, WriteAccess } from "../storage/access.ts";

export async function isKnownAccount(storage: Storage, identity: AccountIdentity): Promise<boolean> {
    return storage.read(async (access) => await access.loadKnownAccount(identity) !== null);
}

export async function approveAccount(storage: Storage, identity: AccountIdentity, name: string | null): Promise<KnownAccount> {
    if (!identity.integration.trim() || !identity.accountId.trim()) throw new Error("Invalid account identity.");
    return storage.write(async (access) => {
        const previous = await access.loadKnownAccount(identity);
        const account = { ...identity, name, approvedAt: previous?.approvedAt ?? Date.now() };
        await access.saveKnownAccount(account);
        return account;
    });
}

export async function writeAccountUpdates<T>(
    storage: Storage,
    identity: AccountIdentity,
    operation: (access: WriteAccess) => Promise<T>,
): Promise<T> {
    return storage.write(async (access) => {
        if (!await access.loadKnownAccount(identity)) throw new Error("Confirm this account before importing its updates.");
        return operation(access);
    });
}
