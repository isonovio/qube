import type { Library } from "#src/data/library/library.ts";
import type { AccountKey } from "#src/data/models/account.ts";
import { type BilibiliAccountStatus, normalizeAccountStatus } from "#integrations/bilibili/data/models/account.ts";

export function accountStatus(library: Pick<Library, "account">, key: AccountKey): BilibiliAccountStatus | null {
    const record = library.account(key);
    if (!record) return null;
    if (record.identity.integration !== "bilibili") throw new Error("Unsupported account integration.");
    return normalizeAccountStatus(record.status);
}
