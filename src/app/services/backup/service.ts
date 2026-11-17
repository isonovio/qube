import type { BackupPlanner } from "../../../data/backup/models/plan.ts";
import { updateBackup } from "../../../data/backup/flows/update.ts";
import { createBackupQueue } from "../../../data/backup/queue.ts";
import { createBackupPlanner } from "../../../data/backup/worker/client.ts";
import { libraryStorage } from "../storage/connection.ts";
import { subscribeLibraryChanges } from "../storage/notifications.ts";
import { directoryFiles, type BackupDirectory } from "../../../data/backup/filesystem/directory.ts";
import { loadBackupState, saveBackupState } from "../../../data/backup/indexeddb/state.ts";
import { removeOldBackups } from "../../../data/backup/flows/prune.ts";

export type BackupStatus = {
    directory: BackupDirectory | null;
    lastSavedAt: number | null;
    busy: boolean;
    error: string;
};
const lockName = "qube:backup";

export async function selectBackupDirectory(directory: BackupDirectory): Promise<void> {
    await navigator.locks.request(lockName, async () => {
        const previous = await loadBackupState();
        if (previous && (await directory.isSameEntry(previous.directory))) {
            await saveBackupState({ ...previous, directory });
        } else {
            await saveBackupState({
                directory,
                chainId: crypto.randomUUID(),
                checkpoint: null,
                lastSavedAt: null,
            });
        }
    });
}

export async function clearOldBackups(): Promise<number> {
    return navigator.locks.request(lockName, async () => {
        const backupState = await loadBackupState();
        if (!backupState?.checkpoint) throw new Error("Create a successful snapshot before removing old backups.");
        return removeOldBackups(await directoryFiles(backupState.directory), backupState.checkpoint);
    });
}

export interface BackupService {
    request(): void;
    stop(): void;
}

export function startBackups(changed: (status: BackupStatus) => void): BackupService {
    let planner: (BackupPlanner & { stop(): void }) | undefined;
    let stopped = false;
    let running = false;
    let revision = 0;
    const queue = createBackupQueue();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let status: BackupStatus = {
        directory: null,
        lastSavedAt: null,
        busy: false,
        error: "",
    };

    function publish(update: Partial<BackupStatus>): void {
        status = { ...status, ...update };
        if (!stopped) changed(status);
    }

    async function run(): Promise<void> {
        if (stopped || running) return;
        running = true;
        const current = revision;
        try {
            await navigator.locks.request(lockName, async () => {
                if (stopped) return;
                const backupState = await loadBackupState();
                publish({
                    directory: backupState?.directory ?? null,
                    lastSavedAt: backupState?.lastSavedAt ?? null,
                });
                if (!backupState) {
                    queue.invalidate();
                    return;
                }
                const now = Date.now();
                const storage = await libraryStorage();
                await updateBackup(
                    {
                        storage,
                        queue,
                        files: async () => {
                            publish({ busy: true, error: "" });
                            return directoryFiles(backupState.directory);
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
                            publish({ lastSavedAt: now });
                        },
                    },
                    backupState.checkpoint,
                    backupState.chainId,
                    now,
                );
                publish({ error: "" });
            });
        } catch (cause) {
            planner?.stop();
            planner = undefined;
            publish({
                error: cause instanceof Error ? cause.message : "Backup failed. Changes will be retried.",
            });
        } finally {
            running = false;
            publish({ busy: false });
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

    const unsubscribe = subscribeLibraryChanges((update) => {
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
        stop() {
            stopped = true;
            unsubscribe();
            planner?.stop();
            clearInterval(daily);
            if (timer !== undefined) clearTimeout(timer);
        },
    };
}
