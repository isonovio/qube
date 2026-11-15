import type {
    prepareBackup,
    BackupRecord,
    Checkpoint,
} from "../../../data/backup/format.ts";

export type BackupPlan = ReturnType<typeof prepareBackup>;
export type PlanRequest = {
    records: BackupRecord[];
    previous: Checkpoint | null;
    chainId: string;
    now: number;
};
export type PlanResponse = { plan: BackupPlan } | { error: string };

export function createBackupPlanner(): {
    prepare: (input: PlanRequest) => Promise<BackupPlan>;
    stop: () => void;
} {
    const worker = new Worker(new URL("./planner-worker.ts", import.meta.url), {
        type: "module",
    });
    let pending:
        | {
              resolve: (plan: BackupPlan) => void;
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
            if (pending)
                return Promise.reject(
                    new Error("Backup comparison is already running."),
                );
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
