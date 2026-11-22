import { type AccountKey, accountKey, type AppAccountRecord } from "#src/data/models/account.ts";

export function accountByKey(library: { readonly accounts: readonly AppAccountRecord[] }, key: AccountKey): AppAccountRecord | null {
    return library.accounts.find((record) => accountKey(record.identity) === key) ?? null;
}
