import { fetchAccount } from "../../../api/endpoints/account.ts";
import { historyCursorKey, type HistoryPage } from "../../../api/endpoints/history.ts";
import { type HistoryAccess } from "../../../data/access/history.ts";
import type { BilibiliAccountStatus } from "../../../data/models/account.ts";
import { accountIdentity } from "../../../data/models/account.ts";
import { videoIdentity } from "../../../data/models/video.ts";
import { UnknownAccountError } from "../../accounts/unknown-account.ts";
import { fetchAccountHistoryPage } from "../../accounts/history-page.ts";
import { historyItem, historyStatus } from "../../../api/adapters/history/convert.ts";
import { nextAccountStatus } from "./load.ts";

export async function refreshHistory(access: HistoryAccess, onPage: (loaded: number) => Promise<void>, shouldStop: () => boolean): Promise<void> {
    if (shouldStop()) return;
    const account = await fetchAccount();
    let current = await access.loadAccountStatus(account);
    if (!current) throw new UnknownAccountError(account);
    const boundary = current.historyLatestViewedAt || (current.historyCursor ? current.historyCursor.viewAt * 1000 : 0);
    let newest = boundary;
    let cursor: HistoryPage["nextCursor"] = null;
    const seen = new Set<string>();
    let loaded = 0;
    while (!shouldStop()) {
        const fetchedAt = Date.now();
        const { page } = await fetchAccountHistoryPage(async (session) => (await access.loadAccountStatus(session)) !== null, cursor, account.id);
        if (shouldStop()) return;
        newest = Math.max(newest, ...page.records.map((record) => record.viewedAt ?? 0));
        const reached =
            page.records.some((record) => record.viewedAt !== null && record.viewedAt < boundary) || (page.nextCursor !== null && page.nextCursor.viewAt * 1000 < boundary);
        const done = !boundary || reached || page.received === 0;
        if (!done && (!page.nextCursor || seen.has(historyCursorKey(page.nextCursor)))) {
            throw new Error("History refresh could not reach its saved position. Retry refresh.");
        }
        const next: BilibiliAccountStatus = {
            ...(current.historyPages === 0 ? nextAccountStatus(current, page, true) : current),
            revision: current.revision + 1,
            historyLatestViewedAt: done ? newest : current.historyLatestViewedAt,
        };
        await access.applyUpdates(
            accountIdentity(account.id),
            next,
            page.records.map((record) => ({
                identity: videoIdentity(record.identifier),
                metadata: historyItem(record, fetchedAt),
                status: historyStatus(record),
            })),
        );
        current = next;
        await onPage(++loaded);
        if (done || shouldStop()) return;
        cursor = page.nextCursor;
        if (cursor) seen.add(historyCursorKey(cursor));
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
