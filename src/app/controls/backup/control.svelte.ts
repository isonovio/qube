import { browseBackupDirectory } from "#src/app/services/backup/directory.ts";
import { backupErrorMessage } from "#src/app/services/backup/errors.ts";
import { type BackupService, type BackupStatus, clearOldBackups, disconnectBackupDirectory, selectBackupDirectory, startBackups } from "#src/app/services/backup/service.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import { createOperation, isRunning, type OperationState } from "#src/app/services/operations/operation.svelte.ts";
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
    // The folder action the user last started; automatic backup runs report through status.
    readonly action: OperationState;
    select(): Promise<void>;
    reconnect(): Promise<void>;
    clear(): Promise<void>;
    disconnect(): Promise<void>;
    openFolder(): Promise<void>;
}

export function createBackupControl(connection: Pick<StorageConnection, "storage" | "subscribe">, jobs: Jobs): BackupActions & { start(): void; dispose(): void } {
    let status = $state.raw<BackupStatus>({ directory: null, lastSavedAt: null, busy: false, error: "" });
    let service: BackupService | undefined;
    const action = createOperation();
    const supported = folderPickerAvailable();
    const cleanup = $effect.root(() => {
        $effect(() => {
            jobs.set("backup", isRunning(action.state) || status.busy ? { label: "Back up library" } : null);
        });
    });

    function describe(fallback: string): (cause: unknown) => string {
        return (cause) => backupErrorMessage(cause, fallback);
    }

    async function chooseFolder(): Promise<void> {
        try {
            await selectBackupDirectory(await chooseDirectory("qube-backups"));
        } catch (cause) {
            if (cause instanceof DOMException && cause.name === "AbortError") return;
            throw cause;
        }
        service?.request();
    }

    async function regainFolder(directory: FileSystemDirectoryHandle): Promise<void> {
        if ((await directory.requestPermission({ mode: "readwrite" })) !== "granted") throw new Error("Write permission was not granted.");
        await selectBackupDirectory(directory);
        service?.request();
    }

    async function forgetFolder(): Promise<string> {
        await disconnectBackupDirectory();
        status = { directory: null, lastSavedAt: null, busy: false, error: "" };
        service?.request();
        return "Disconnected. Existing backup files were kept.";
    }

    return {
        supported,
        get status() {
            return status;
        },
        get action() {
            return action.state;
        },
        start() {
            service = startBackups(connection, (next) => {
                status = next;
            });
        },
        dispose() {
            cleanup();
            service?.stop();
            jobs.set("backup", null);
        },
        async select() {
            await action.run(chooseFolder, describe("Could not select backup folder."));
        },
        async reconnect() {
            const directory = status.directory;
            if (directory) await action.run(() => regainFolder(directory), describe("Could not reconnect."));
        },
        async disconnect() {
            await action.run(forgetFolder, describe("Could not disconnect the backup folder."));
        },
        async openFolder() {
            const directory = status.directory;
            if (directory) await action.run(() => browseBackupDirectory(directory), describe("Could not open the backup folder."));
        },
        async clear() {
            if (!window.confirm("Delete backups older than the latest snapshot in this Qube backup set? The latest snapshot and all later increments will be kept.")) return;
            await action.run(async () => `Removed ${await clearOldBackups()} older backup files.`, "Could not remove older backups.");
        },
    };
}
