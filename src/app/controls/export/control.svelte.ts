import type { SnapshotExport } from "#src/app/services/export/snapshot.ts";
import { createJobControl } from "#src/app/services/jobs/control.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import { createOperation, type OperationState } from "#src/app/services/operations/operation.svelte.ts";
import { downloadFile } from "#src/data/filesystem/download.ts";

export interface ExportControl {
    readonly state: OperationState;
    exportSnapshot(): Promise<void>;
    dispose(): void;
}

export function createExportControl(jobs: Jobs, prepare: () => Promise<SnapshotExport>): ExportControl {
    const operation = createOperation();
    const job = createJobControl(jobs, "export");

    async function downloadSnapshot(): Promise<string | void> {
        job.start("Export snapshot", false);
        try {
            const file = await prepare();
            if (job.disposed()) return;
            downloadFile(file.filename, file.data);
            return "Snapshot download started.";
        } catch (cause) {
            if (!job.disposed()) throw cause;
        } finally {
            job.finish();
        }
    }

    return {
        get state() {
            return operation.state;
        },
        async exportSnapshot() {
            if (!job.disposed()) await operation.run(downloadSnapshot, "Could not export the library.");
        },
        dispose: job.dispose,
    };
}
