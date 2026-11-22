import type { DirectoryFiles } from "./access.ts";

export interface DirectoryHandle extends FileSystemDirectoryHandle {
    queryPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
    requestPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
    values(): AsyncIterableIterator<FileSystemDirectoryHandle | FileSystemFileHandle>;
}

export function folderPickerAvailable(): boolean {
    return typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === "function";
}

export function chooseDirectory(id: string): Promise<DirectoryHandle> {
    const picker = (
        window as unknown as {
            showDirectoryPicker(options: { id: string; mode: "readwrite" }): Promise<DirectoryHandle>;
        }
    ).showDirectoryPicker;
    if (!picker) throw new Error("Folder access is unavailable. In Brave, enable File System Access API at brave://flags/#file-system-access-api and relaunch.");
    return picker.call(window, { id, mode: "readwrite" });
}

export function directoryFiles(folder: DirectoryHandle): DirectoryFiles {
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
            for await (const entry of folder.values()) if (entry.kind === "file") names.push(entry.name);
            return names;
        },
        async remove(name) {
            await folder.removeEntry(name);
        },
    };
}
