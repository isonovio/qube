import type { RefreshState } from "#integrations/bilibili/data/models/refresh-state.ts";

export const refreshStateKey = "qube:bilibili:refresh";

export function readRefreshState(storage: Pick<Storage, "getItem">): RefreshState {
    const defaults: RefreshState = {
        lastFinishedAt: null,
        lastSuccessAt: null,
        lastFailureAt: null,
        lastError: "",
    };
    try {
        const value = JSON.parse(storage.getItem(refreshStateKey) ?? "null");
        if (!value || typeof value !== "object") return defaults;
        const timestamp = (value: unknown): number | null => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null);
        return {
            lastFinishedAt: timestamp(value.lastFinishedAt),
            lastSuccessAt: timestamp(value.lastSuccessAt),
            lastFailureAt: timestamp(value.lastFailureAt),
            lastError: typeof value.lastError === "string" ? value.lastError : "",
        };
    } catch {
        return defaults;
    }
}

export function saveRefreshState(storage: Pick<Storage, "getItem" | "setItem">, update: Partial<RefreshState>): RefreshState {
    const state = { ...readRefreshState(storage), ...update };
    storage.setItem(refreshStateKey, JSON.stringify(state));
    return state;
}
