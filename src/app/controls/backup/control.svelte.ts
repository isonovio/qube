import { browseBackupDirectory } from "#src/app/services/backup/directory.ts";
import { backupErrorMessage } from "#src/app/services/backup/errors.ts";
import { type BackupService, type BackupStatus, clearOldBackups, disconnectBackupDirectory, selectBackupDirectory, startBackups } from "#src/app/services/backup/service.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import type { StorageConnection } from "#src/app/services/storage/connection.ts";
import { chooseDirectory, folderPickerAvailable } from "#src/data/filesystem/directory.ts";

export interface BackupActions {
    readonly status: {
        readonly directory: { readonly name: string } | null;
        readonly lastSavedAt: number | null;
        readonly busy: boolean;
        readonly error: string;
    };
    readonly supported: boolean;
    readonly working: boolean;
    readonly error: string;
    readonly message: string;
    select(): Promise<void>;
    reconnect(): Promise<void>;
    clear(): Promise<void>;
    disconnect(): Promise<void>;
    openFolder(): Promise<void>;
}

export function createBackupControl(connection: Pick<StorageConnection, "storage" | "subscribe">, jobs: Jobs): BackupActions & { start(): void; dispose(): void } {
    let status = $state.raw<BackupStatus>({
        directory: null,
        lastSavedAt: null,
        busy: false,
        error: "",
    });
    let working = $state(false);
    let error = $state("");
    let message = $state("");
    let service: BackupService | undefined;
    const cleanup = $effect.root(() => {
        $effect(() => {
            jobs.set("backup", working || status.busy ? { label: "Back up library" } : null);
        });
    });
    function dispose(): void {
        cleanup();
        service?.stop();
        jobs.set("backup", null);
    }
    const supported = folderPickerAvailable();

    function start(): void {
        service = startBackups(connection, (next) => {
            status = next;
        });
    }

    async function select(): Promise<void> {
        working = true;
        error = "";
        message = "";
        try {
            const directory = await chooseDirectory("qube-backups");
            await selectBackupDirectory(directory);
            service?.request();
        } catch (cause) {
            if (!(cause instanceof DOMException && cause.name === "AbortError")) error = backupErrorMessage(cause, "Could not select backup folder.");
        } finally {
            working = false;
        }
    }

    async function reconnect(): Promise<void> {
        if (!status.directory) return;
        working = true;
        error = "";
        try {
            if (
                (await status.directory.requestPermission({
                    mode: "readwrite",
                })) !== "granted"
            )
                throw new Error("Write permission was not granted.");
            await selectBackupDirectory(status.directory);
            service?.request();
        } catch (cause) {
            error = backupErrorMessage(cause, "Could not reconnect.");
        } finally {
            working = false;
        }
    }

    async function disconnect(): Promise<void> {
        if (working) return;
        working = true;
        error = "";
        message = "";
        try {
            await disconnectBackupDirectory();
            status = { directory: null, lastSavedAt: null, busy: false, error: "" };
            message = "Disconnected. Existing backup files were kept.";
            service?.request();
        } catch (cause) {
            error = backupErrorMessage(cause, "Could not disconnect the backup folder.");
        } finally {
            working = false;
        }
    }

    async function openFolder(): Promise<void> {
        if (working || !status.directory) return;
        working = true;
        error = "";
        message = "";
        try {
            await browseBackupDirectory(status.directory);
        } catch (cause) {
            error = backupErrorMessage(cause, "Could not open the backup folder.");
        } finally {
            working = false;
        }
    }

    async function clear(): Promise<void> {
        if (!window.confirm("Delete backups older than the latest snapshot in this Qube backup set? The latest snapshot and all later increments will be kept.")) return;
        working = true;
        error = "";
        message = "";
        try {
            message = `Removed ${await clearOldBackups()} older backup files.`;
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not remove older backups.";
        } finally {
            working = false;
        }
    }

    return {
        start,
        dispose,
        select,
        reconnect,
        clear,
        disconnect,
        openFolder,
        supported,
        get status() {
            return status;
        },
        get working() {
            return working;
        },
        get error() {
            return error;
        },
        get message() {
            return message;
        },
    };
}
