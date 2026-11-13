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
