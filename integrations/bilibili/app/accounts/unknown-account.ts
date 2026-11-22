import type { BilibiliSession } from "#integrations/bilibili/api/endpoints/session.ts";

export class UnknownAccountError extends Error {
    account: BilibiliSession;

    constructor(account: BilibiliSession) {
        super("Confirm this account before loading its history.");
        this.account = account;
    }
}
