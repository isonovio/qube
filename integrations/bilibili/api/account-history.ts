import { fetchAccount, type BilibiliAccount } from "./account.ts";
import { fetchHistoryPage, type HistoryCursor, type HistoryPage } from "./history.ts";

export type AccountHistoryPage = { account: BilibiliAccount; page: HistoryPage };

export class UnknownAccountError extends Error {
    account: BilibiliAccount;

    constructor(account: BilibiliAccount) {
        super("Confirm this account before loading its history.");
        this.account = account;
    }
}

export async function fetchAccountHistoryPage(
    isKnown: (account: BilibiliAccount) => Promise<boolean>,
    cursor: HistoryCursor | null = null,
    expectedAccountId: string | null = null,
): Promise<AccountHistoryPage> {
    if (cursor && !expectedAccountId) throw new Error("An older-history request requires the preview's account identity.");
    const before = await fetchAccount();
    if (expectedAccountId !== null && before.id !== expectedAccountId) {
        throw new Error("The Bilibili account changed. Load recent history to start a new preview.");
    }
    if (!await isKnown(before)) throw new UnknownAccountError(before);
    const page = await fetchHistoryPage(cursor);
    const after = await fetchAccount();
    if (after.id !== before.id) {
        throw new Error("The Bilibili account changed while loading history. This page was not accepted; load recent history again.");
    }
    if (!await isKnown(after)) throw new UnknownAccountError(after);
    return { account: after, page };
}
