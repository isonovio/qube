import type { DirectoryFiles } from "./access.ts";

export function folderPickerAvailable(): boolean {
    return typeof window.showDirectoryPicker === "function";
}

export function chooseDirectory(id: string): Promise<FileSystemDirectoryHandle> {
    if (!folderPickerAvailable()) throw new Error("Folder access is unavailable. In Brave, enable File System Access API at brave://flags/#file-system-access-api and relaunch.");
    return window.showDirectoryPicker({ id, mode: "readwrite" });
}

export function directoryFiles(folder: FileSystemDirectoryHandle): DirectoryFiles {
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
