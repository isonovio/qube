import { fetchAccount } from "../apis/account.ts";
import {
    fetchAccountHistoryPage,
    UnknownAccountError,
} from "./account-history.ts";
import { historyCursorKey, type HistoryPage } from "../apis/history.ts";
import type { BilibiliAccountStatus } from "../models/account.ts";
import { historyItem, historyStatus } from "./history-update.ts";
import { nextAccountStatus, type HistoryAccess } from "./history.ts";

export async function refreshHistory(
    access: HistoryAccess,
    onPage: (loaded: number) => Promise<void>,
    shouldStop: () => boolean,
): Promise<void> {
    if (shouldStop()) return;
    const account = await fetchAccount();
    let current = await access.loadAccountStatus(account);
    if (!current) throw new UnknownAccountError(account);
    const boundary =
        current.historyLatestViewedAt ||
        (current.historyCursor ? current.historyCursor.viewAt * 1000 : 0);
    let newest = boundary;
    let cursor: HistoryPage["nextCursor"] = null;
    const seen = new Set<string>();
    let loaded = 0;
    while (!shouldStop()) {
        const fetchedAt = Date.now();
        const { page } = await fetchAccountHistoryPage(
            async (session) =>
                (await access.loadAccountStatus(session)) !== null,
            cursor,
            account.id,
        );
        if (shouldStop()) return;
        newest = Math.max(
            newest,
            ...page.records.map((record) => record.viewedAt ?? 0),
        );
        const reached =
            page.records.some(
                (record) =>
                    record.viewedAt !== null && record.viewedAt < boundary,
            ) ||
            (page.nextCursor !== null &&
                page.nextCursor.viewAt * 1000 < boundary);
        const done = !boundary || reached || page.received === 0;
        if (
            !done &&
            (!page.nextCursor || seen.has(historyCursorKey(page.nextCursor)))
        ) {
            throw new Error(
                "History refresh could not reach its saved position. Retry refresh.",
            );
        }
        const next: BilibiliAccountStatus = {
            ...(current.historyPages === 0
                ? nextAccountStatus(current, page, true)
                : current),
            revision: current.revision + 1,
            historyLatestViewedAt: done
                ? newest
                : current.historyLatestViewedAt,
        };
        await access.applyUpdates(
            next,
            page.records.map((record) => ({
                item: historyItem(record, fetchedAt),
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
