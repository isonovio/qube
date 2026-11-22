import type { RestoreCandidate, RestoreControl } from "../../contracts/restore.ts";
import { createJobControl } from "../../services/jobs/control.ts";
import { chooseFile } from "../../../data/filesystem/file.ts";

export function createRestoreControl(prepare: (file: File) => Promise<RestoreCandidate>, reload: () => void): RestoreControl {
    let busy = $state(false);
    let error = $state("");
    let preview = $state.raw<RestoreControl["preview"]>(null);
    let candidate: RestoreCandidate | null = null;
    const job = createJobControl("restore");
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
                const file = await chooseFile(".json.gz,.gz");
                if (!file || job.disposed()) return;
                job.start("Validate snapshot", false);
                const prepared = await prepare(file);
                if (job.disposed()) return;
                candidate = prepared;
                preview = { ...prepared.preview, filename: file.name };
            } catch (cause) {
                if (!job.disposed()) error = cause instanceof Error ? cause.message : "Could not read snapshot.";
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
                await candidate.restore();
                clear();
                if (!job.disposed()) reload();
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
