import { accountKey, type AccountIdentity, type AppAccountRecord } from "../../models/account.ts";

export function accountByIdentity(library: { readonly accounts: readonly AppAccountRecord[] }, identity: AccountIdentity): AppAccountRecord | null {
    const key = accountKey(identity);
    return library.accounts.find((record) => accountKey(record.identity) === key) ?? null;
}

export function isKnownAccount(library: { readonly accounts: readonly AppAccountRecord[] }, identity: AccountIdentity): boolean {
    return accountByIdentity(library, identity) !== null;
}
