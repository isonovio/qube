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
        const value: unknown = JSON.parse(storage.getItem(refreshStateKey) ?? "null");
        if (!value || typeof value !== "object") return defaults;
        const saved: Partial<Record<keyof RefreshState, unknown>> = value;
        const timestamp = (value: unknown): number | null => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null);
        return {
            lastFinishedAt: timestamp(saved.lastFinishedAt),
            lastSuccessAt: timestamp(saved.lastSuccessAt),
            lastFailureAt: timestamp(saved.lastFailureAt),
            lastError: typeof saved.lastError === "string" ? saved.lastError : "",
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
