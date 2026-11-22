import type { StorageConnection } from "#src/app/services/storage/connection.ts";

import { openBackupFiles } from "./directory.ts";
import { backupErrorMessage } from "./errors.ts";
import { removeOldBackups } from "./flows/prune.ts";
import { updateBackup } from "./flows/update.ts";
import { clearBackupState, loadBackupState, saveBackupState } from "./indexeddb/state.ts";
import { backupLockName } from "./lock.ts";
import type { BackupPlanner } from "./models/plan.ts";
import { createBackupQueue } from "./queue.ts";
import { prepareBackupDirectory } from "./selection.ts";
import { createBackupPlanner } from "./worker/client.ts";

export type BackupStatus = {
    connection: { directory: FileSystemDirectoryHandle; lastSavedAt: number | null } | null;
    // Automatic backup runs only; folder actions the user starts are reported by the control.
    run: { phase: "idle" } | { phase: "running" } | { phase: "failed"; message: string };
};

export const disconnectedBackup: BackupStatus = { connection: null, run: { phase: "idle" } };

export async function selectBackupDirectory(directory: FileSystemDirectoryHandle): Promise<void> {
    await navigator.locks.request(backupLockName, async () => {
        await saveBackupState(await prepareBackupDirectory(directory, await loadBackupState()));
    });
}

export async function disconnectBackupDirectory(): Promise<void> {
    await navigator.locks.request(backupLockName, clearBackupState);
}

export async function clearOldBackups(): Promise<number> {
    return navigator.locks.request(backupLockName, async () => {
        const backupState = await loadBackupState();
        if (!backupState?.checkpoint) throw new Error("Create a successful snapshot before removing old backups.");
        return removeOldBackups(await openBackupFiles(backupState.directory), backupState.checkpoint);
    });
}

export interface BackupService {
    request(): void;
    disconnect(): Promise<void>;
    stop(): void;
}

export function startBackups(connection: Pick<StorageConnection, "storage" | "subscribe">, changed: (status: BackupStatus) => void): BackupService {
    let planner: (BackupPlanner & { stop(): void }) | undefined;
    let stopped = false;
    let running = false;
    let revision = 0;
    const queue = createBackupQueue();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let status = disconnectedBackup;

    function publish(update: Partial<BackupStatus>): void {
        status = { ...status, ...update };
        if (!stopped) changed(status);
    }

    async function run(): Promise<void> {
        if (stopped || running) return;
        running = true;
        const current = revision;
        try {
            await navigator.locks.request(backupLockName, async () => {
                if (stopped) return;
                const backupState = await loadBackupState();
                if (!backupState) {
                    publish(disconnectedBackup);
                    queue.invalidate();
                    return;
                }
                publish({ connection: { directory: backupState.directory, lastSavedAt: backupState.lastSavedAt } });
                const now = Date.now();
                const storage = await connection.storage();
                await updateBackup(
                    {
                        storage,
                        queue,
                        files: async () => {
                            publish({ run: { phase: "running" } });
                            return openBackupFiles(backupState.directory);
                        },
                        prepare: (input) => {
                            planner ??= createBackupPlanner();
                            return planner.prepare(input);
                        },
                        save: async (checkpoint) => {
                            await saveBackupState({
                                ...backupState,
                                checkpoint,
                                lastSavedAt: now,
                            });
                            publish({ connection: { directory: backupState.directory, lastSavedAt: now } });
                        },
                    },
                    backupState.checkpoint,
                    backupState.chainId,
                    now,
                );
                publish({ run: { phase: "idle" } });
            });
        } catch (cause) {
            planner?.stop();
            planner = undefined;
            publish({ run: { phase: "failed", message: backupErrorMessage(cause, "Backup failed. Changes will be retried.") } });
        } finally {
            running = false;
            if (revision !== current) schedule();
        }
    }

    function schedule(): void {
        if (stopped || timer !== undefined) return;
        timer = setTimeout(() => {
            timer = undefined;
            void run();
        }, 1000);
    }

    function request(): void {
        queue.invalidate();
        revision++;
        schedule();
    }

    async function disconnect(): Promise<void> {
        await disconnectBackupDirectory();
        publish(disconnectedBackup);
        request();
    }

    const unsubscribe = connection.subscribe((update) => {
        queue.push(update);
        revision++;
        schedule();
    });
    const daily = setInterval(() => {
        void run();
    }, 60000);
    void run();
    return {
        request,
        disconnect,
        stop() {
            stopped = true;
            unsubscribe();
            planner?.stop();
            clearInterval(daily);
            if (timer !== undefined) clearTimeout(timer);
        },
    };
}
