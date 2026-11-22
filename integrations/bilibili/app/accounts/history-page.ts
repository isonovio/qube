import type { Library } from "#src/data/library/library.ts";
import { fetchHistoryPage, type HistoryPage } from "#integrations/bilibili/api/endpoints/history.ts";
import type { BilibiliSession } from "#integrations/bilibili/api/endpoints/session.ts";
import type { HistoryCursor } from "#integrations/bilibili/data/models/history-cursor.ts";

import { fetchWithAccountChecks } from "./checks.ts";

export type AccountHistoryPage = {
    account: BilibiliSession;
    page: HistoryPage;
};

const accountChanged = {
    before: "The Bilibili account changed. Load recent history to start a new preview.",
    after: "The Bilibili account changed while loading history. This page was not accepted; load recent history again.",
};

export async function fetchAccountHistoryPage(
    library: Pick<Library, "account">,
    cursor: HistoryCursor | null = null,
    expectedAccountId: string | null = null,
): Promise<AccountHistoryPage> {
    if (cursor && !expectedAccountId) throw new Error("An older-history request requires the preview's account identity.");
    const { account, result } = await fetchWithAccountChecks(library, expectedAccountId, accountChanged, () => fetchHistoryPage(cursor));
    return { account, page: result };
}
