import { fetchAccount, type BilibiliSession } from "./api/account.ts";
import { fetchAccountHistoryPage, UnknownAccountError } from "./api/account-history.ts";
import { historyCursorKey, type HistoryPage } from "./api/history.ts";
import type { BilibiliAccountStatus } from "./models/account.ts";
import { historyItem, historyStatus } from "./api/history-update.ts";
import type { BilibiliVideo, BilibiliVideoStatus } from "./models/video.ts";

export type HistoryLoadResult = { account: BilibiliSession; page: HistoryPage | null; accountStatus: BilibiliAccountStatus };
export type HistoryLoadRequest = { mode: "recent" | "older" | "resume"; accountStatus?: BilibiliAccountStatus };

export type VideoUpdate = { item: BilibiliVideo; status: BilibiliVideoStatus };

export interface HistoryAccess {
    loadAccountStatus(account: BilibiliSession): Promise<BilibiliAccountStatus | null>;
    applyUpdates(status: BilibiliAccountStatus, updates: VideoUpdate[]): Promise<void>;
}

export function nextAccountStatus(previous: BilibiliAccountStatus, page: HistoryPage, restart: boolean): BilibiliAccountStatus {
    if (!restart && !previous.historyCursor) throw new Error("There is no older history cursor to continue.");
    const seen = new Set(restart ? [] : previous.historySeenCursors);
    if (!restart && previous.historyCursor) seen.add(historyCursorKey(previous.historyCursor));
    const repeated = page.nextCursor !== null && seen.has(historyCursorKey(page.nextCursor));
    return {
        ...previous, revision: previous.revision + 1,
        historyLatestViewedAt: Math.max(previous.historyLatestViewedAt ?? 0, ...page.records.map((record) => record.viewedAt ?? 0)),
        historyCursor: repeated || page.received === 0 ? null : page.nextCursor,
        historySeenCursors: [...seen], historyPages: restart ? 1 : previous.historyPages + 1,
        historyStopReason: repeated ? "Bilibili repeated a cursor. Loading stopped; load recent history to restart."
            : page.received === 0 ? "No more history was returned."
            : !page.nextCursor ? "Bilibili did not provide a usable next-page cursor." : "",
    };
}

export async function loadHistory(access: HistoryAccess, input: HistoryLoadRequest): Promise<HistoryLoadResult> {
    const account = await fetchAccount();
    const current = await access.loadAccountStatus(account);
    if (!current) throw new UnknownAccountError(account);
    if (input.mode === "older" && input.accountStatus?.accountId !== account.id) {
        throw new Error("The Bilibili account changed. Load recent history or resume this account's history.");
    }
    const previous = input.mode === "older" ? input.accountStatus! : current;
    if (input.mode === "resume" && previous.historyPages > 0 && !previous.historyCursor) {
        return { account, page: null, accountStatus: previous };
    }
    const restart = input.mode === "recent" || previous.historyPages === 0;
    const fetchedAt = Date.now();
    const fetched = await fetchAccountHistoryPage(async (session) => await access.loadAccountStatus(session) !== null,
        restart ? null : previous.historyCursor, account.id);
    const status = nextAccountStatus(previous, fetched.page, restart);
    const updates = fetched.page.records.map((record) => ({ item: historyItem(record, fetchedAt), status: historyStatus(record) }));
    await access.applyUpdates(status, updates);
    return { account: fetched.account, page: fetched.page, accountStatus: status };
}

export async function loadAllHistory(
    access: HistoryAccess,
    onPage: (result: HistoryLoadResult) => Promise<void>,
    shouldStop: () => boolean,
): Promise<HistoryLoadResult | null> {
    let result: HistoryLoadResult | null = null;
    while (!shouldStop()) {
        result = await loadHistory(access, result
            ? { mode: "older", accountStatus: result.accountStatus }
            : { mode: "recent" });
        await onPage(result);
        if (!result.accountStatus.historyCursor || shouldStop()) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
    return result;
}

export async function refreshHistory(
    access: HistoryAccess,
    onPage: (loaded: number) => Promise<void>,
    shouldStop: () => boolean,
): Promise<void> {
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
        const { page } = await fetchAccountHistoryPage(async (session) => await access.loadAccountStatus(session) !== null, cursor, account.id);
        if (shouldStop()) return;
        newest = Math.max(newest, ...page.records.map((record) => record.viewedAt ?? 0));
        const reached = page.records.some((record) => record.viewedAt !== null && record.viewedAt < boundary)
            || (page.nextCursor !== null && page.nextCursor.viewAt * 1000 < boundary);
        const done = !boundary || reached || page.received === 0;
        if (!done && (!page.nextCursor || seen.has(historyCursorKey(page.nextCursor)))) {
            throw new Error("History refresh could not reach its saved position. Retry refresh.");
        }
        const next: BilibiliAccountStatus = {
            ...(current.historyPages === 0 ? nextAccountStatus(current, page, true) : current), revision: current.revision + 1,
            historyLatestViewedAt: done ? newest : current.historyLatestViewedAt,
        };
        await access.applyUpdates(next, page.records.map((record) => ({ item: historyItem(record, fetchedAt), status: historyStatus(record) })));
        current = next;
        await onPage(++loaded);
        if (done || shouldStop()) return;
        cursor = page.nextCursor;
        if (cursor) seen.add(historyCursorKey(cursor));
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
