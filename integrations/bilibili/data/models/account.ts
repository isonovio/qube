import type { AccountIdentity, AccountStatus } from "../../../../src/data/models/account.ts";
import type { HistoryCursor } from "./history-cursor.ts";

export function accountIdentity(id: string): AccountIdentity {
    return { integration: "bilibili", id };
}
export interface FollowingsStatus {
    feedIds: string[];
    fetchedAt: number | null;
}
export interface HistoryStatus {
    latestViewedAt: number | null;
    cursor: HistoryCursor | null;
    seenCursors: string[];
    pages: number;
    stopReason: string;
}
export interface DynamicsCoverage {
    startAt: number;
    endAt: number;
    olderOffset: string | null;
}
export interface DynamicsUpdate {
    mode: "recent" | "older";
    endAt: number;
    targetAt: number;
    oldestAt: number;
    offset: string | null;
    seenOffsets: string[];
}
export interface DynamicsStatus {
    coverage: DynamicsCoverage | null;
    pending: DynamicsUpdate | null;
}
export interface BilibiliAccountStatus extends AccountStatus {
    revision: number;
    followings: FollowingsStatus;
    history: HistoryStatus;
    dynamics: DynamicsStatus;
}
export function normalizeAccountStatus(status: AccountStatus): BilibiliAccountStatus {
    const current = status as Partial<BilibiliAccountStatus>;
    return {
        ...status,
        revision: current.revision ?? 0,
        followings: current.followings ?? { feedIds: [], fetchedAt: null },
        history: current.history ?? { latestViewedAt: null, cursor: null, seenCursors: [], pages: 0, stopReason: "" },
        dynamics: current.dynamics ?? { coverage: null, pending: null },
    };
}
