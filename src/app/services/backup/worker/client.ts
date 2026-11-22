import type { BackupPlan, BackupPlanner } from "#src/app/services/backup/models/plan.ts";

import type { PlanResponse } from "./messages.ts";

export function createBackupPlanner(): BackupPlanner & { stop(): void } {
    const worker = new Worker(new URL("./entry.ts", import.meta.url), {
        type: "module",
    });
    let pending:
        | {
              resolve: (plan: BackupPlan | null) => void;
              reject: (error: Error) => void;
          }
        | undefined;
    worker.onmessage = (event: MessageEvent<PlanResponse>) => {
        const current = pending;
        pending = undefined;
        if ("error" in event.data) current?.reject(new Error(event.data.error));
        else current?.resolve(event.data.plan);
    };
    worker.onerror = () => {
        pending?.reject(new Error("Backup comparison failed."));
        pending = undefined;
    };
    return {
        prepare(input) {
            if (pending) return Promise.reject(new Error("Backup comparison is already running."));
            return new Promise((resolve, reject) => {
                pending = { resolve, reject };
                try {
                    worker.postMessage(input);
                } catch (cause) {
                    pending = undefined;
                    reject(cause);
                }
            });
        },
        stop() {
            worker.terminate();
            pending?.reject(new Error("Backup comparison stopped."));
            pending = undefined;
        },
    };
}
