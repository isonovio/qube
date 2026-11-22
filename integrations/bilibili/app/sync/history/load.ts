import type { Library } from "#src/data/library/library.ts";
import type { AccountIdentity } from "#src/data/models/account.ts";
import { historyVideoUpdate } from "#integrations/bilibili/api/adapters/history/convert.ts";
import { fetchAccount } from "#integrations/bilibili/api/endpoints/account.ts";
import { historyCursorKey, type HistoryPage } from "#integrations/bilibili/api/endpoints/history.ts";
import { type BilibiliSession } from "#integrations/bilibili/api/endpoints/session.ts";
import { fetchAccountHistoryPage } from "#integrations/bilibili/app/accounts/history-page.ts";
import { UnknownAccountError } from "#integrations/bilibili/app/accounts/unknown-account.ts";
import type { BilibiliAccountStatus } from "#integrations/bilibili/data/models/account.ts";
import { accountIdentity } from "#integrations/bilibili/data/models/account.ts";
import { accountStatus } from "#integrations/bilibili/data/queries/account.ts";
import { applyVideoUpdates } from "#integrations/bilibili/data/updates/history.ts";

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
    if (!restart && !previous.history.cursor) throw new Error("There is no older history cursor to continue.");
    const seen = new Set(restart ? [] : previous.history.seenCursors);
    if (!restart && previous.history.cursor) seen.add(historyCursorKey(previous.history.cursor));
    const repeated = page.nextCursor !== null && seen.has(historyCursorKey(page.nextCursor));
    return {
        ...previous,
        revision: previous.revision + 1,
        history: {
            ...previous.history,
            latestViewedAt: Math.max(previous.history.latestViewedAt ?? 0, ...page.records.map((record) => record.viewedAt ?? 0)),
            cursor: repeated || page.received === 0 ? null : page.nextCursor,
            seenCursors: [...seen],
            pages: restart ? 1 : previous.history.pages + 1,
            stopReason: repeated
                ? "Bilibili repeated a cursor. Loading stopped; load recent history to restart."
                : page.received === 0
                  ? "No more history was returned."
                  : !page.nextCursor
                    ? "Bilibili did not provide a usable next-page cursor."
                    : "",
        },
    };
}

export async function loadHistory(library: Library, input: HistoryLoadRequest): Promise<HistoryLoadResult> {
    await library.ready();
    const account = await fetchAccount();
    const current = accountStatus(library, accountIdentity(account.id));
    if (!current) throw new UnknownAccountError(account);
    if (input.mode === "older" && (input.previous?.identity.integration !== "bilibili" || input.previous.identity.id !== account.id)) {
        throw new Error("The Bilibili account changed. Load recent history or resume this account's history.");
    }
    const previous = input.mode === "older" ? input.previous!.status : current;
    if (input.mode === "resume" && previous.history.pages > 0 && !previous.history.cursor) {
        return { account, page: null, accountStatus: previous };
    }
    const restart = input.mode === "recent" || previous.history.pages === 0;
    const fetchedAt = Date.now();
    const fetched = await fetchAccountHistoryPage(
        async (session) => accountStatus(library, accountIdentity(session.id)) !== null,
        restart ? null : previous.history.cursor,
        account.id,
    );
    const status = nextAccountStatus(previous, fetched.page, restart);
    const updates = fetched.page.records.map((record) => historyVideoUpdate(record, fetchedAt));
    await applyVideoUpdates(library, accountIdentity(account.id), status, updates);
    return {
        account: fetched.account,
        page: fetched.page,
        accountStatus: status,
    };
}
