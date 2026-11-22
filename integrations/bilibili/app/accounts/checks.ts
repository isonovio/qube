import type { Library } from "#src/data/library/library.ts";
import { fetchAccount } from "#integrations/bilibili/api/endpoints/account.ts";
import type { BilibiliSession } from "#integrations/bilibili/api/endpoints/session.ts";
import { bilibiliAccountKey, type BilibiliAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import { accountStatus } from "#integrations/bilibili/data/queries/account.ts";

import { UnknownAccountError } from "./unknown-account.ts";

type Accounts = Pick<Library, "account">;

function approvedStatus(library: Accounts, account: BilibiliSession): BilibiliAccountStatus {
    const status = accountStatus(library, bilibiliAccountKey(account.id));
    if (!status) throw new UnknownAccountError(account);
    return status;
}

// The signed-in account and its saved status. An account that is not approved yet raises UnknownAccountError.
export async function signedInAccount(library: Accounts): Promise<{ account: BilibiliSession; status: BilibiliAccountStatus }> {
    const account = await fetchAccount();
    return { account, status: approvedStatus(library, account) };
}

// One personalized request, accepted only when the same approved account is signed in before and after it.
// The two checks are separate requests, so a switch away and back between them cannot be seen; writes re-check the account in their transaction.
export async function fetchWithAccountChecks<T>(
    library: Accounts,
    expectedAccountId: string | null,
    changed: { before: string; after: string },
    request: () => Promise<T>,
): Promise<{ account: BilibiliSession; result: T }> {
    const before = await fetchAccount();
    if (expectedAccountId !== null && before.id !== expectedAccountId) throw new Error(changed.before);
    approvedStatus(library, before);
    const result = await request();
    const after = await fetchAccount();
    if (after.id !== before.id) throw new Error(changed.after);
    approvedStatus(library, after);
    return { account: after, result };
}
