import { createJobControl } from "#src/app/services/jobs/control.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import { errorMessage } from "#src/app/services/operations/operation.svelte.ts";
import type { RestoreSelection } from "#src/app/services/restore/candidate.ts";

export type RestoreState =
    | { phase: "idle" }
    | { phase: "preparing" }
    | { phase: "failed"; message: string }
    // Awaiting confirmation. failure reports a restore attempt that did not commit; the selection stays for a retry.
    | { phase: "ready"; selection: RestoreSelection; failure: string | null }
    | { phase: "restoring"; selection: RestoreSelection };

export interface RestoreControl {
    readonly state: RestoreState;
    select(): Promise<void>;
    restore(): Promise<void>;
    cancel(): void;
    dispose(): void;
}

export function createRestoreControl(jobs: Jobs, select: () => Promise<RestoreSelection | null>, reload: () => void, jobId = "restore"): RestoreControl {
    let state = $state.raw<RestoreState>({ phase: "idle" });
    const job = createJobControl(jobs, jobId);

    async function advance(label: string, next: () => Promise<RestoreState>): Promise<void> {
        job.start(label, false);
        try {
            state = await next();
        } finally {
            job.finish();
        }
    }

    async function prepare(): Promise<RestoreState> {
        try {
            const selection = await select();
            return selection && !job.disposed() ? { phase: "ready", selection, failure: null } : { phase: "idle" };
        } catch (cause) {
            if (job.disposed() || (cause instanceof DOMException && cause.name === "AbortError")) return { phase: "idle" };
            return { phase: "failed", message: errorMessage(cause, "Could not prepare recovery.") };
        }
    }

    async function replaceLibrary(selection: RestoreSelection): Promise<RestoreState> {
        try {
            const result = await selection.candidate.restore();
            if (!job.disposed()) {
                if (result?.warning) window.alert(result.warning);
                reload();
            }
            return { phase: "idle" };
        } catch (cause) {
            return job.disposed() ? { phase: "idle" } : { phase: "ready", selection, failure: errorMessage(cause, "Could not restore snapshot.") };
        }
    }

    function confirmed(): boolean {
        return window.confirm(
            "Replace the entire Qube library with this snapshot? Current items, feeds, accounts, categories and statuses will be replaced. This does not merge records. Qube will reload afterward; reload other open Qube tabs too.",
        );
    }

    return {
        get state() {
            return state;
        },
        async select() {
            if (restoreBusy(state) || job.disposed()) return;
            state = { phase: "preparing" };
            await advance("Prepare recovery", prepare);
        },
        async restore() {
            if (state.phase !== "ready" || job.disposed() || !confirmed()) return;
            const { selection } = state;
            state = { phase: "restoring", selection };
            await advance("Restore snapshot", () => replaceLibrary(selection));
        },
        cancel() {
            if (!restoreBusy(state)) state = { phase: "idle" };
        },
        dispose() {
            state = { phase: "idle" };
            job.dispose();
        },
    };
}

export function restoreBusy(state: RestoreState): boolean {
    return state.phase === "preparing" || state.phase === "restoring";
}

export function restoreFailure(state: RestoreState): string {
    return state.phase === "failed" ? state.message : state.phase === "ready" ? (state.failure ?? "") : "";
}

export function restoreSelection(state: RestoreState): RestoreSelection | null {
    return state.phase === "ready" || state.phase === "restoring" ? state.selection : null;
}
