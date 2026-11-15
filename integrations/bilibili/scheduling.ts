export const refreshIntervalMs = 5 * 60000;
export type RefreshSchedule = {
    lastFinishedAt: number | null;
    lastSuccessAt: number | null;
    lastFailureAt: number | null;
    lastError: string;
};
export const refreshScheduleKey = "qube:bilibili:refresh";

export function readRefreshSchedule(
    storage: Pick<Storage, "getItem">,
): RefreshSchedule {
    const defaults: RefreshSchedule = {
        lastFinishedAt: null,
        lastSuccessAt: null,
        lastFailureAt: null,
        lastError: "",
    };
    try {
        const value = JSON.parse(storage.getItem(refreshScheduleKey) ?? "null");
        if (!value || typeof value !== "object") return defaults;
        const timestamp = (value: unknown): number | null =>
            typeof value === "number" &&
            Number.isSafeInteger(value) &&
            value >= 0
                ? value
                : null;
        return {
            lastFinishedAt: timestamp(value.lastFinishedAt),
            lastSuccessAt: timestamp(value.lastSuccessAt),
            lastFailureAt: timestamp(value.lastFailureAt),
            lastError:
                typeof value.lastError === "string" ? value.lastError : "",
        };
    } catch {
        return defaults;
    }
}

export function saveRefreshSchedule(
    storage: Pick<Storage, "getItem" | "setItem">,
    update: Partial<RefreshSchedule>,
): RefreshSchedule {
    const schedule = { ...readRefreshSchedule(storage), ...update };
    storage.setItem(refreshScheduleKey, JSON.stringify(schedule));
    return schedule;
}

export function refreshDue(schedule: RefreshSchedule, now: number): boolean {
    return (
        schedule.lastFinishedAt === null ||
        now >= schedule.lastFinishedAt + refreshIntervalMs
    );
}

export function finishRefresh(
    storage: Pick<Storage, "getItem" | "setItem">,
    now: number,
    error: string,
    stopped: boolean,
): RefreshSchedule {
    return saveRefreshSchedule(storage, {
        lastFinishedAt: now,
        ...(!stopped
            ? error
                ? { lastFailureAt: now, lastError: error }
                : { lastSuccessAt: now }
            : {}),
    });
}
