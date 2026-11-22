export function chooseFile(accept: string): Promise<File | null> {
    return new Promise((resolve, reject) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = accept;
        input.hidden = true;
        function finish(file: File | null): void {
            input.remove();
            resolve(file);
        }
        input.addEventListener("change", () => finish(input.files?.[0] ?? null), { once: true });
        input.addEventListener("cancel", () => finish(null), { once: true });
        try {
            document.body.append(input);
            input.click();
        } catch (error) {
            input.remove();
            reject(error);
        }
    });
}
