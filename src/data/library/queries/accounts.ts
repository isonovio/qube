import { accountKey, type AccountIdentity, type AppAccountRecord } from "../../models/account.ts";

export function isKnownAccount(library: { readonly accounts: readonly AppAccountRecord[] }, identity: AccountIdentity): boolean {
    const key = accountKey(identity);
    return library.accounts.some((record) => accountKey(record.identity) === key);
}
