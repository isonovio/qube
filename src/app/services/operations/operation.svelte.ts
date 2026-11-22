export type OperationState = { phase: "idle" } | { phase: "running" } | { phase: "succeeded"; message: string } | { phase: "failed"; message: string };

export interface Operation {
    readonly state: OperationState;
    // Ignored while a run is in flight. Work may return a message to report; the result tells whether it completed.
    run(work: () => Promise<string | void>, failure: string | ((cause: unknown) => string)): Promise<boolean>;
    // Forgets the last outcome; a run in flight is left alone.
    clear(): void;
}

export function createOperation(): Operation {
    let state = $state.raw<OperationState>({ phase: "idle" });

    return {
        get state() {
            return state;
        },
        async run(work, failure) {
            if (state.phase === "running") return false;
            state = { phase: "running" };
            try {
                const message = await work();
                state = message ? { phase: "succeeded", message } : { phase: "idle" };
                return true;
            } catch (cause) {
                state = { phase: "failed", message: typeof failure === "string" ? errorMessage(cause, failure) : failure(cause) };
                return false;
            }
        },
        clear() {
            if (state.phase !== "running") state = { phase: "idle" };
        },
    };
}

export function errorMessage(cause: unknown, fallback: string): string {
    return cause instanceof Error ? cause.message : fallback;
}

export function isRunning(state: OperationState): boolean {
    return state.phase === "running";
}

export function failureMessage(state: OperationState): string {
    return state.phase === "failed" ? state.message : "";
}

export function successMessage(state: OperationState): string {
    return state.phase === "succeeded" ? state.message : "";
}
