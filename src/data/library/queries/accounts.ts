import { accountKey, type AccountIdentity, type AppAccountRecord } from "#src/data/models/account.ts";

export function accountByIdentity(library: { readonly accounts: readonly AppAccountRecord[] }, identity: AccountIdentity): AppAccountRecord | null {
    const key = accountKey(identity);
    return library.accounts.find((record) => accountKey(record.identity) === key) ?? null;
}
