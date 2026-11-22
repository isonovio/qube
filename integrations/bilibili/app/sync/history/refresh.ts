import type { Library } from "#src/data/library/library.ts";
import { historyVideoUpdate } from "#integrations/bilibili/api/adapters/history/convert.ts";
import { historyCursorKey, type HistoryPage } from "#integrations/bilibili/api/endpoints/history.ts";
import { signedInAccount } from "#integrations/bilibili/app/accounts/checks.ts";
import { fetchAccountHistoryPage } from "#integrations/bilibili/app/accounts/history-page.ts";
import { pauseBetweenPages } from "#integrations/bilibili/app/sync/pause.ts";
import type { BilibiliAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import { bilibiliAccountKey } from "#integrations/bilibili/data/models/account.ts";
import { applyVideoUpdates } from "#integrations/bilibili/data/updates/history.ts";

import { nextAccountStatus } from "./load.ts";

export async function refreshHistory(library: Library, onPage: (loaded: number) => Promise<void>, shouldStop: () => boolean): Promise<void> {
    await library.ready();
    if (shouldStop()) return;
    const signedIn = await signedInAccount(library);
    const account = signedIn.account;
    let current = signedIn.status;
    const boundary = current.history.latestViewedAt || (current.history.cursor ? current.history.cursor.viewAt * 1000 : 0);
    let newest = boundary;
    let cursor: HistoryPage["nextCursor"] = null;
    const seen = new Set<string>();
    let loaded = 0;
    while (!shouldStop()) {
        const fetchedAt = Date.now();
        const { page } = await fetchAccountHistoryPage(library, cursor, account.id);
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
            revision: current.revision,
            history: {
                ...base.history,
                latestViewedAt: done ? newest : current.history.latestViewedAt,
            },
        };
        current = await applyVideoUpdates(
            library,
            bilibiliAccountKey(account.id),
            next,
            page.records.map((record) => historyVideoUpdate(record, fetchedAt)),
        );
        await onPage(++loaded);
        if (done || shouldStop()) return;
        cursor = page.nextCursor;
        if (cursor) seen.add(historyCursorKey(cursor));
        await pauseBetweenPages();
    }
}
