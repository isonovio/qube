import { minute } from "#src/data/duration.ts";
import type { RefreshState } from "#integrations/bilibili/data/models/refresh-state.ts";

export const refreshIntervalMs = 5 * minute;

export function refreshDue(state: RefreshState, now: number): boolean {
    return state.lastFinishedAt === null || now >= state.lastFinishedAt + refreshIntervalMs;
}

export function refreshOutcome(now: number, error: string, stopped: boolean): Partial<RefreshState> {
    return {
        lastFinishedAt: now,
        ...(!stopped ? (error ? { lastFailureAt: now, lastError: error } : { lastSuccessAt: now }) : {}),
    };
}
