export type RefreshState = {
    lastFinishedAt: number | null;
    lastSuccessAt: number | null;
    lastFailureAt: number | null;
    lastError: string;
};
