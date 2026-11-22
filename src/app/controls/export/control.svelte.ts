import type { SnapshotExport } from "#src/app/services/export/snapshot.ts";
import { createJobControl } from "#src/app/services/jobs/control.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import { downloadFile } from "#src/data/filesystem/download.ts";

export interface ExportControl {
    readonly busy: boolean;
    readonly error: string;
    readonly message: string;
    exportSnapshot(): Promise<void>;
    dispose(): void;
}

export function createExportControl(jobs: Jobs, prepare: () => Promise<SnapshotExport>): ExportControl {
    let busy = $state(false);
    let error = $state("");
    let message = $state("");
    const job = createJobControl(jobs, "export");
    return {
        get busy() {
            return busy;
        },
        get error() {
            return error;
        },
        get message() {
            return message;
        },
        async exportSnapshot() {
            if (busy || job.disposed()) return;
            busy = true;
            error = "";
            message = "";
            job.start("Export snapshot", false);
            try {
                const file = await prepare();
                if (job.disposed()) return;
                downloadFile(file.filename, file.data);
                message = "Snapshot download started.";
            } catch (cause) {
                if (!job.disposed()) error = cause instanceof Error ? cause.message : "Could not export the library.";
            } finally {
                busy = false;
                job.finish();
            }
        },
        dispose: job.dispose,
    };
}
