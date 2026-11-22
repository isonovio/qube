export async function browseDirectory(directory: FileSystemDirectoryHandle): Promise<void> {
    if (typeof window.showOpenFilePicker !== "function") throw new Error("Browsing a folder in a file dialog is unavailable in this browser.");
    try {
        await window.showOpenFilePicker({ startIn: directory, multiple: false });
    } catch (cause) {
        if (!(cause instanceof DOMException && cause.name === "AbortError")) throw cause;
    }
}
