import type { AccountIdentity, AccountStatus } from "../../../../src/data/models/account.ts";
import type { HistoryCursor } from "./history-cursor.ts";

export function accountIdentity(id: string): AccountIdentity {
    return { integration: "bilibili", id };
}

export interface BilibiliAccountStatus extends AccountStatus {
    revision: number;
    followedFeedIds?: string[];
    followingsFetchedAt?: number;
    historyLatestViewedAt?: number;
    dynamicsStartAt?: number;
    dynamicsEndAt?: number;
    dynamicsOlderOffset?: string | null;
    dynamicsUpdate?: {
        mode: "recent" | "older";
        endAt: number;
        targetAt: number;
        oldestAt: number;
        offset: string | null;
        seenOffsets: string[];
    };
    historyCursor: HistoryCursor | null;
    historySeenCursors: string[];
    historyStopReason: string;
    historyPages: number;
}

export function normalizeAccountStatus(status: AccountStatus): BilibiliAccountStatus {
    return {
        revision: 0,
        historyCursor: null,
        historySeenCursors: [],
        historyStopReason: "",
        historyPages: 0,
        ...status,
    };
}
