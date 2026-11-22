import { browseDirectory } from "../../../data/filesystem/browse.ts";
import { directoryFiles } from "../../../data/filesystem/directory.ts";
import type { DirectoryFiles } from "../../../data/filesystem/access.ts";

export async function openBackupFiles(directory: FileSystemDirectoryHandle): Promise<DirectoryFiles> {
    if ((await directory.queryPermission({ mode: "readwrite" })) !== "granted") {
        throw new Error("Folder permission is needed. Click Reconnect to resume backups.");
    }
    return directoryFiles(await directory.getDirectoryHandle("Qube backups", { create: true }));
}

export async function browseBackupDirectory(directory: FileSystemDirectoryHandle): Promise<void> {
    await browseDirectory(await directory.getDirectoryHandle("Qube backups"));
}
