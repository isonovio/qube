import type { RestoreSelection } from "../../contracts/restore.ts";
import type { Storage } from "../../../data/library/access.ts";
import type { SnapshotValidator } from "../../../data/snapshot/library/restore.ts";
import { chooseDirectory, directoryFiles, type DirectoryHandle } from "../../../data/filesystem/directory.ts";
import { backupLockName } from "./lock.ts";
import { loadBackupState, saveBackupState } from "./indexeddb/state.ts";
import { prepareFolderRecovery } from "./flows/recover.ts";

export async function selectBackupRecovery(storage: () => Promise<Storage>, validators: readonly SnapshotValidator[]): Promise<RestoreSelection> {
    const directory = await chooseDirectory("qube-backup-recovery");
    return navigator.locks.request(backupLockName, async () => {
        async function disconnected(): Promise<void> {
            if (await loadBackupState()) throw new Error("A backup folder is already connected. Recovery is only available before connecting a folder.");
        }
        await disconnected();
        let folder: FileSystemDirectoryHandle;
        try {
            folder = await directory.getDirectoryHandle("Qube backups");
        } catch (error) {
            if (error instanceof DOMException && error.name === "NotFoundError")
                throw new Error("Choose the original backup folder containing the Qube backups subfolder.", { cause: error });
            throw error;
        }
        const candidate = await prepareFolderRecovery(directoryFiles(folder as DirectoryHandle), await storage(), validators, async () => {
            await saveBackupState({ directory, chainId: crypto.randomUUID(), checkpoint: null, lastSavedAt: null });
        });
        return {
            name: directory.name,
            candidate: {
                preview: candidate.preview,
                restore: async () =>
                    await navigator.locks.request(backupLockName, async () => {
                        await disconnected();
                        return candidate.restore();
                    }),
            },
        };
    });
}
