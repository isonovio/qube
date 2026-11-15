import type { AccountIdentity } from "../models/account.ts";
import type { Storage } from "../storage/access.ts";

export async function isKnownAccount(
    storage: Storage,
    identity: AccountIdentity,
): Promise<boolean> {
    return storage.read(
        async (access) => (await access.loadAccountRecord(identity)) !== null,
    );
}
