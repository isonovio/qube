import { fetchAccount } from "#integrations/bilibili/api/endpoints/account.ts";
import { fetchHistoryPage, type HistoryPage } from "#integrations/bilibili/api/endpoints/history.ts";
import type { BilibiliSession } from "#integrations/bilibili/api/endpoints/session.ts";
import type { HistoryCursor } from "#integrations/bilibili/data/models/history-cursor.ts";

import { UnknownAccountError } from "./unknown-account.ts";

export type AccountHistoryPage = {
    account: BilibiliSession;
    page: HistoryPage;
};

export async function fetchAccountHistoryPage(
    isKnown: (account: BilibiliSession) => Promise<boolean>,
    cursor: HistoryCursor | null = null,
    expectedAccountId: string | null = null,
): Promise<AccountHistoryPage> {
    if (cursor && !expectedAccountId) throw new Error("An older-history request requires the preview's account identity.");
    const before = await fetchAccount();
    if (expectedAccountId !== null && before.id !== expectedAccountId) {
        throw new Error("The Bilibili account changed. Load recent history to start a new preview.");
    }
    if (!(await isKnown(before))) throw new UnknownAccountError(before);
    const page = await fetchHistoryPage(cursor);
    const after = await fetchAccount();
    if (after.id !== before.id) {
        throw new Error("The Bilibili account changed while loading history. This page was not accepted; load recent history again.");
    }
    if (!(await isKnown(after))) throw new UnknownAccountError(after);
    return { account: after, page };
}
