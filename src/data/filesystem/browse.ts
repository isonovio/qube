export async function browseDirectory(directory: FileSystemDirectoryHandle): Promise<void> {
    const picker = (
        window as unknown as {
            showOpenFilePicker?: (options: { startIn: FileSystemDirectoryHandle; multiple: boolean }) => Promise<FileSystemFileHandle[]>;
        }
    ).showOpenFilePicker;
    if (!picker) throw new Error("Browsing a folder in a file dialog is unavailable in this browser.");
    try {
        await picker.call(window, { startIn: directory, multiple: false });
    } catch (cause) {
        if (!(cause instanceof DOMException && cause.name === "AbortError")) throw cause;
    }
}
