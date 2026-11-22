import type { DirectoryFiles } from "#src/data/filesystem/access.ts";
import { browseDirectory } from "#src/data/filesystem/browse.ts";
import { directoryFiles } from "#src/data/filesystem/directory.ts";

// Backup files live in this subfolder of the folder the user chooses.
export const backupFolderName = "Qube backups";

export async function openBackupFiles(directory: FileSystemDirectoryHandle): Promise<DirectoryFiles> {
    if ((await directory.queryPermission({ mode: "readwrite" })) !== "granted") {
        throw new Error("Folder permission is needed. Click Reconnect to resume backups.");
    }
    return directoryFiles(await directory.getDirectoryHandle(backupFolderName, { create: true }));
}

export async function browseBackupDirectory(directory: FileSystemDirectoryHandle): Promise<void> {
    await browseDirectory(await directory.getDirectoryHandle(backupFolderName));
}
