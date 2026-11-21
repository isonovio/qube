import { normalizeAccountStatus, type BilibiliAccountStatus } from "../models/account.ts";
import { object } from "./object.ts";

export function migrateAccountStatus(value: unknown): BilibiliAccountStatus {
    const source = object(value);
    if (source.history && source.followings && source.dynamics) return normalizeAccountStatus(source);
    const {
        followedFeedIds,
        followingsFetchedAt,
        historyLatestViewedAt,
        historyCursor,
        historySeenCursors,
        historyStopReason,
        historyPages,
        dynamicsStartAt,
        dynamicsEndAt,
        dynamicsOlderOffset,
        dynamicsUpdate,
        ...rest
    } = source;
    if ((dynamicsStartAt === undefined) !== (dynamicsEndAt === undefined)) throw new Error("Incomplete dynamics coverage.");
    return normalizeAccountStatus({
        ...rest,
        followings: { feedIds: followedFeedIds ?? [], fetchedAt: followingsFetchedAt ?? null },
        history: {
            latestViewedAt: historyLatestViewedAt ?? null,
            cursor: historyCursor ?? null,
            seenCursors: historySeenCursors ?? [],
            stopReason: historyStopReason ?? "",
            pages: historyPages ?? 0,
        },
        dynamics: {
            coverage: dynamicsStartAt === undefined ? null : { startAt: dynamicsStartAt, endAt: dynamicsEndAt, olderOffset: dynamicsOlderOffset ?? null },
            pending: dynamicsUpdate ?? null,
        },
    });
}
