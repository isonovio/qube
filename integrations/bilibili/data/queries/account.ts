import type { Library } from "#src/data/library/library.ts";
import type { AccountIdentity } from "#src/data/models/account.ts";
import { normalizeAccountStatus, type BilibiliAccountStatus } from "#integrations/bilibili/data/models/account.ts";

export function accountStatus(library: Library, identity: AccountIdentity): BilibiliAccountStatus | null {
    if (identity.integration !== "bilibili") throw new Error("Unsupported account integration.");
    const record = library.account(identity);
    return record ? normalizeAccountStatus(record.status) : null;
}
