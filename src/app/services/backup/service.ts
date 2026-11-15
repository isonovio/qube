import { createBackupPlanner } from "./planner.ts";
import { libraryStorage, subscribeLibraryChanges } from "../storage/library.ts";
import { captureLibrary } from "../../../data/queries/backup.ts";
import { backupDay } from "../../../data/backup/format.ts";
import {
    directoryFiles,
    type BackupDirectory,
} from "../../../data/storage/filesystem/directory.ts";
import {
    loadBackupSettings,
    saveBackupSettings,
} from "../../../data/storage/backup/settings.ts";
import { removeOldBackups, writeBackup } from "./engine.ts";

export type BackupStatus = {
    directory: BackupDirectory | null;
    lastSavedAt: number | null;
    busy: boolean;
    error: string;
};
const lockName = "qube:backup";

export async function selectBackupDirectory(
    directory: BackupDirectory,
): Promise<void> {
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
        if (!settings?.checkpoint)
            throw new Error(
                "Create a successful snapshot before removing old backups.",
            );
        return removeOldBackups(
            await directoryFiles(settings.directory),
            settings.checkpoint,
        );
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
    let backedUpRevision = -1;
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
                    backedUpRevision = current;
                    return;
                }
                const now = Date.now();
                if (
                    current === backedUpRevision &&
                    settings.checkpoint?.snapshotDay === backupDay(now) &&
                    !status.error
                )
                    return;
                publish({ busy: true, error: "" });
                const files = await directoryFiles(settings.directory);
                const storage = await libraryStorage();
                await writeBackup(
                    {
                        files,
                        capture: () => captureLibrary(storage),
                        prepare: (records, previous, chainId, time) => {
                            planner ??= createBackupPlanner();
                            return planner.prepare({
                                records,
                                previous,
                                chainId,
                                now: time,
                            });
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
                backedUpRevision = current;
            });
        } catch (cause) {
            planner?.stop();
            planner = undefined;
            publish({
                error:
                    cause instanceof Error
                        ? cause.message
                        : "Backup failed. Changes will be retried.",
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
        revision++;
        schedule();
    }

    const unsubscribe = subscribeLibraryChanges(request);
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
