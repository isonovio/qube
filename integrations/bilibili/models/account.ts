import type { Account, AccountMetadata, AccountStatus } from "../../../src/models/account.ts";
import type { HistoryCursor } from "../api/history.ts";

export interface BilibiliAccount extends Account {
    integration: "bilibili";
    metadata: AccountMetadata;
}

export interface BilibiliAccountStatus extends AccountStatus {
    integration: "bilibili";
    followedFeedIds?: string[];
    followingsFetchedAt?: number;
    historyLatestViewedAt?: number;
    historyCursor: HistoryCursor | null;
    historySeenCursors: string[];
    historyStopReason: string;
    historyPages: number;
}
