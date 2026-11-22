export function downloadFile(filename: string, data: Blob): void {
    const url = URL.createObjectURL(data);
    const link = document.createElement("a");
    try {
        link.href = url;
        link.download = filename;
        document.body.append(link);
        link.click();
    } finally {
        link.remove();
        // Allow the browser to consume the URL before releasing its data.
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
}
