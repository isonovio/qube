import { updateBackup } from "../../../data/backup/update.ts";
import { createBackupQueue } from "../../../data/backup/queue.ts";
import { createBackupPlanner } from "../../../data/backup/planner.ts";
import { libraryStorage } from "../storage/connection.ts";
import { subscribeLibraryChanges } from "../storage/notifications.ts";
import { directoryFiles, type BackupDirectory } from "../../../data/backup/filesystem/directory.ts";
import { loadBackupSettings, saveBackupSettings } from "../../../data/backup/indexeddb/settings.ts";
import { removeOldBackups } from "../../../data/backup/engine.ts";

export type BackupStatus = {
    directory: BackupDirectory | null;
    lastSavedAt: number | null;
    busy: boolean;
    error: string;
};
const lockName = "qube:backup";

export async function selectBackupDirectory(directory: BackupDirectory): Promise<void> {
    await navigator.locks.request(lockName, async () => {
        const previous = await loadBackupSettings();
        if (previous && (await directory.isSameEntry(previous.directory))) {
            await saveBackupSettings({ ...previous, directory });
        } else {
            await saveBackupSettings({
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
        const settings = await loadBackupSettings();
        if (!settings?.checkpoint) throw new Error("Create a successful snapshot before removing old backups.");
        return removeOldBackups(await directoryFiles(settings.directory), settings.checkpoint);
    });
}

export function startBackups(changed: (status: BackupStatus) => void): {
    request: () => void;
    stop: () => void;
} {
    let planner: ReturnType<typeof createBackupPlanner> | undefined;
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
                const settings = await loadBackupSettings();
                publish({
                    directory: settings?.directory ?? null,
                    lastSavedAt: settings?.lastSavedAt ?? null,
                });
                if (!settings) {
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
                            return directoryFiles(settings.directory);
                        },
                        prepare: (input) => {
                            planner ??= createBackupPlanner();
                            return planner.prepare(input);
                        },
                        save: async (checkpoint) => {
                            await saveBackupSettings({
                                ...settings,
                                checkpoint,
                                lastSavedAt: now,
                            });
                            publish({ lastSavedAt: now });
                        },
                    },
                    settings.checkpoint,
                    settings.chainId,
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
