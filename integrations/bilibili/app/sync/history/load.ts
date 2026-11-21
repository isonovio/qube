import type { AccountIdentity } from "../../../../../src/data/models/account.ts";
import { fetchAccount } from "../../../api/endpoints/account.ts";
import { historyCursorKey, type HistoryPage } from "../../../api/endpoints/history.ts";
import { type BilibiliSession } from "../../../data/access/session.ts";
import type { HistoryAccess } from "../../../data/access/history.ts";
import type { BilibiliAccountStatus } from "../../../data/models/account.ts";
import { accountIdentity } from "../../../data/models/account.ts";
import { videoIdentity } from "../../../data/models/video.ts";
import { UnknownAccountError } from "../../accounts/unknown-account.ts";
import { fetchAccountHistoryPage } from "../../accounts/history-page.ts";
import { historyItem, historyStatus } from "../../../api/adapters/history/convert.ts";

export type HistoryLoadResult = {
    account: BilibiliSession;
    page: HistoryPage | null;
    accountStatus: BilibiliAccountStatus;
};
export type HistoryLoadRequest = {
    mode: "recent" | "older" | "resume";
    previous?: { identity: AccountIdentity; status: BilibiliAccountStatus };
};

export function nextAccountStatus(previous: BilibiliAccountStatus, page: HistoryPage, restart: boolean): BilibiliAccountStatus {
    if (!restart && !previous.historyCursor) throw new Error("There is no older history cursor to continue.");
    const seen = new Set(restart ? [] : previous.historySeenCursors);
    if (!restart && previous.historyCursor) seen.add(historyCursorKey(previous.historyCursor));
    const repeated = page.nextCursor !== null && seen.has(historyCursorKey(page.nextCursor));
    return {
        ...previous,
        revision: previous.revision + 1,
        historyLatestViewedAt: Math.max(previous.historyLatestViewedAt ?? 0, ...page.records.map((record) => record.viewedAt ?? 0)),
        historyCursor: repeated || page.received === 0 ? null : page.nextCursor,
        historySeenCursors: [...seen],
        historyPages: restart ? 1 : previous.historyPages + 1,
        historyStopReason: repeated
            ? "Bilibili repeated a cursor. Loading stopped; load recent history to restart."
            : page.received === 0
              ? "No more history was returned."
              : !page.nextCursor
                ? "Bilibili did not provide a usable next-page cursor."
                : "",
    };
}

export async function loadHistory(access: HistoryAccess, input: HistoryLoadRequest): Promise<HistoryLoadResult> {
    const account = await fetchAccount();
    const current = await access.loadAccountStatus(account);
    if (!current) throw new UnknownAccountError(account);
    if (input.mode === "older" && (input.previous?.identity.integration !== "bilibili" || input.previous.identity.id !== account.id)) {
        throw new Error("The Bilibili account changed. Load recent history or resume this account's history.");
    }
    const previous = input.mode === "older" ? input.previous!.status : current;
    if (input.mode === "resume" && previous.historyPages > 0 && !previous.historyCursor) {
        return { account, page: null, accountStatus: previous };
    }
    const restart = input.mode === "recent" || previous.historyPages === 0;
    const fetchedAt = Date.now();
    const fetched = await fetchAccountHistoryPage(async (session) => (await access.loadAccountStatus(session)) !== null, restart ? null : previous.historyCursor, account.id);
    const status = nextAccountStatus(previous, fetched.page, restart);
    const updates = fetched.page.records.map((record) => ({
        identity: videoIdentity(record.identifier),
        metadata: historyItem(record, fetchedAt),
        status: historyStatus(record),
    }));
    await access.applyUpdates(accountIdentity(account.id), status, updates);
    return {
        account: fetched.account,
        page: fetched.page,
        accountStatus: status,
    };
}
