import type { Library } from "#src/data/library/library.ts";
import type { AccountKey } from "#src/data/models/account.ts";
import { type BilibiliAccountStatus, normalizeAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import { isBilibili } from "#integrations/bilibili/data/models/integration.ts";

export type AccountReader = Pick<Library, "account">;

export function accountStatus(library: AccountReader, key: AccountKey): BilibiliAccountStatus | null {
    const record = library.account(key);
    if (!record) return null;
    if (!isBilibili(record.identity)) throw new Error("Unsupported account integration.");
    return normalizeAccountStatus(record.status);
}
