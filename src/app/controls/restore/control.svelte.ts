import { createJobControl } from "#src/app/services/jobs/control.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import type { RestoreCandidate, RestoreSelection } from "#src/app/services/restore/candidate.ts";
import type { PreparedRestore } from "#src/data/snapshot/library/restore.ts";

export interface RestoreControl {
    readonly busy: boolean;
    readonly error: string;
    readonly preview: (PreparedRestore["preview"] & { name: string }) | null;
    select(): Promise<void>;
    restore(): Promise<void>;
    cancel(): void;
    dispose(): void;
}

export function createRestoreControl(jobs: Jobs, select: () => Promise<RestoreSelection | null>, reload: () => void, jobId = "restore"): RestoreControl {
    let busy = $state(false);
    let error = $state("");
    let preview = $state.raw<RestoreControl["preview"]>(null);
    let candidate: RestoreCandidate | null = null;
    const job = createJobControl(jobs, jobId);
    function clear(): void {
        preview = null;
        candidate = null;
    }
    return {
        get busy() {
            return busy;
        },
        get error() {
            return error;
        },
        get preview() {
            return preview;
        },
        async select() {
            if (busy || job.disposed()) return;
            busy = true;
            error = "";
            clear();
            try {
                job.start("Prepare recovery", false);
                const selected = await select();
                if (!selected || job.disposed()) return;
                candidate = selected.candidate;
                preview = { ...candidate.preview, name: selected.name };
            } catch (cause) {
                if (!job.disposed() && !(cause instanceof DOMException && cause.name === "AbortError"))
                    error = cause instanceof Error ? cause.message : "Could not prepare recovery.";
            } finally {
                busy = false;
                job.finish();
            }
        },
        async restore() {
            if (busy || job.disposed() || !candidate) return;
            if (
                !window.confirm(
                    "Replace the entire Qube library with this snapshot? Current items, feeds, accounts, categories and statuses will be replaced. This does not merge records. Qube will reload afterward; reload other open Qube tabs too.",
                )
            )
                return;
            busy = true;
            error = "";
            job.start("Restore snapshot", false);
            try {
                const result = await candidate.restore();
                clear();
                if (!job.disposed()) {
                    if (result?.warning) window.alert(result.warning);
                    reload();
                }
            } catch (cause) {
                if (!job.disposed()) error = cause instanceof Error ? cause.message : "Could not restore snapshot.";
            } finally {
                busy = false;
                job.finish();
            }
        },
        cancel() {
            if (!busy) {
                clear();
                error = "";
            }
        },
        dispose() {
            clear();
            job.dispose();
        },
    };
}
