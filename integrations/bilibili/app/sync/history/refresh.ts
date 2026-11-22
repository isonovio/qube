import type { Library } from "#src/data/library/library.ts";
import { historyVideoUpdate } from "#integrations/bilibili/api/adapters/history/convert.ts";
import { fetchAccount } from "#integrations/bilibili/api/endpoints/account.ts";
import { historyCursorKey, type HistoryPage } from "#integrations/bilibili/api/endpoints/history.ts";
import { fetchAccountHistoryPage } from "#integrations/bilibili/app/accounts/history-page.ts";
import { UnknownAccountError } from "#integrations/bilibili/app/accounts/unknown-account.ts";
import type { BilibiliAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import { bilibiliAccountKey } from "#integrations/bilibili/data/models/account.ts";
import { accountStatus } from "#integrations/bilibili/data/queries/account.ts";
import { applyVideoUpdates } from "#integrations/bilibili/data/updates/history.ts";

import { nextAccountStatus } from "./load.ts";

export async function refreshHistory(library: Library, onPage: (loaded: number) => Promise<void>, shouldStop: () => boolean): Promise<void> {
    await library.ready();
    if (shouldStop()) return;
    const account = await fetchAccount();
    let current = accountStatus(library, bilibiliAccountKey(account.id));
    if (!current) throw new UnknownAccountError(account);
    const boundary = current.history.latestViewedAt || (current.history.cursor ? current.history.cursor.viewAt * 1000 : 0);
    let newest = boundary;
    let cursor: HistoryPage["nextCursor"] = null;
    const seen = new Set<string>();
    let loaded = 0;
    while (!shouldStop()) {
        const fetchedAt = Date.now();
        const { page } = await fetchAccountHistoryPage(async (session) => accountStatus(library, bilibiliAccountKey(session.id)) !== null, cursor, account.id);
        if (shouldStop()) return;
        newest = Math.max(newest, ...page.records.map((record) => record.viewedAt ?? 0));
        const reached =
            page.records.some((record) => record.viewedAt !== null && record.viewedAt < boundary) || (page.nextCursor !== null && page.nextCursor.viewAt * 1000 < boundary);
        const done = !boundary || reached || page.received === 0;
        if (!done && (!page.nextCursor || seen.has(historyCursorKey(page.nextCursor)))) {
            throw new Error("History refresh could not reach its saved position. Retry refresh.");
        }
        const base = current.history.pages === 0 ? nextAccountStatus(current, page, true) : current;
        const next: BilibiliAccountStatus = {
            ...base,
            revision: current.revision + 1,
            history: {
                ...base.history,
                latestViewedAt: done ? newest : current.history.latestViewedAt,
            },
        };
        await applyVideoUpdates(
            library,
            bilibiliAccountKey(account.id),
            next,
            page.records.map((record) => historyVideoUpdate(record, fetchedAt)),
        );
        current = next;
        await onPage(++loaded);
        if (done || shouldStop()) return;
        cursor = page.nextCursor;
        if (cursor) seen.add(historyCursorKey(cursor));
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
