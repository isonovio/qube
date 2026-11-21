import type { Storage } from "../../../../../src/data/library/access.ts";
import type { AccountIdentity } from "../../../../../src/data/models/account.ts";
import { normalizeAccountStatus, type BilibiliAccountStatus } from "../../models/account.ts";

export async function loadBilibiliAccountStatus(storage: Storage, identity: AccountIdentity): Promise<BilibiliAccountStatus | null> {
    if (identity.integration !== "bilibili") throw new Error("Unsupported account integration.");
    const record = await storage.read((access) => access.loadAccountRecord(identity));
    if (!record) return null;
    return normalizeAccountStatus(record.status);
}
