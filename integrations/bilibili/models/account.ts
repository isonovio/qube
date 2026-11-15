import type {
    Account,
    AccountMetadata,
    AccountStatus,
} from "../../../src/data/models/account.ts";
import type { HistoryCursor } from "../apis/history.ts";

export interface BilibiliAccount extends Account {
    integration: "bilibili";
    metadata: AccountMetadata;
}

export interface BilibiliAccountStatus extends AccountStatus {
    integration: "bilibili";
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
