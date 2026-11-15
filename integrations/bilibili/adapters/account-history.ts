import { fetchAccount, type BilibiliSession } from "../apis/account.ts";
import {
    fetchHistoryPage,
    type HistoryCursor,
    type HistoryPage,
} from "../apis/history.ts";

export type AccountHistoryPage = {
    account: BilibiliSession;
    page: HistoryPage;
};

export class UnknownAccountError extends Error {
    account: BilibiliSession;

    constructor(account: BilibiliSession) {
        super("Confirm this account before loading its history.");
        this.account = account;
    }
}

export async function fetchAccountHistoryPage(
    isKnown: (account: BilibiliSession) => Promise<boolean>,
    cursor: HistoryCursor | null = null,
    expectedAccountId: string | null = null,
): Promise<AccountHistoryPage> {
    if (cursor && !expectedAccountId)
        throw new Error(
            "An older-history request requires the preview's account identity.",
        );
    const before = await fetchAccount();
    if (expectedAccountId !== null && before.id !== expectedAccountId) {
        throw new Error(
            "The Bilibili account changed. Load recent history to start a new preview.",
        );
    }
    if (!(await isKnown(before))) throw new UnknownAccountError(before);
    const page = await fetchHistoryPage(cursor);
    const after = await fetchAccount();
    if (after.id !== before.id) {
        throw new Error(
            "The Bilibili account changed while loading history. This page was not accepted; load recent history again.",
        );
    }
    if (!(await isKnown(after))) throw new UnknownAccountError(after);
    return { account: after, page };
}
