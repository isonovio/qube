import type { BackupFiles } from "../backup/access.ts";

export interface BackupDirectory extends FileSystemDirectoryHandle {
    queryPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
    requestPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
    values(): AsyncIterableIterator<
        FileSystemDirectoryHandle | FileSystemFileHandle
    >;
}

export function folderPickerAvailable(): boolean {
    return (
        typeof (window as unknown as { showDirectoryPicker?: unknown })
            .showDirectoryPicker === "function"
    );
}

export function chooseDirectory(): Promise<BackupDirectory> {
    const picker = (
        window as unknown as {
            showDirectoryPicker(options: {
                id: string;
                mode: "readwrite";
            }): Promise<BackupDirectory>;
        }
    ).showDirectoryPicker;
    if (!picker)
        throw new Error(
            "Folder access is unavailable. In Brave, enable File System Access API at brave://flags/#file-system-access-api and relaunch.",
        );
    return picker.call(window, { id: "qube-backups", mode: "readwrite" });
}

export async function directoryFiles(
    directory: BackupDirectory,
): Promise<BackupFiles> {
    if (
        (await directory.queryPermission({ mode: "readwrite" })) !== "granted"
    ) {
        throw new Error(
            "Folder permission is needed. Click Reconnect to resume backups.",
        );
    }
    const folder = (await directory.getDirectoryHandle("Qube backups", {
        create: true,
    })) as BackupDirectory;
    return {
        async read(name) {
            return (await folder.getFileHandle(name)).getFile();
        },
        async write(name, data) {
            const handle = await folder.getFileHandle(name, { create: true });
            const stream = await handle.createWritable();
            try {
                await stream.write(data);
                await stream.close();
            } catch (error) {
                await stream.abort().catch(() => {});
                throw error;
            }
        },
        async names() {
            const names: string[] = [];
            for await (const entry of folder.values())
                if (entry.kind === "file") names.push(entry.name);
            return names;
        },
        async remove(name) {
            await folder.removeEntry(name);
        },
    };
}
