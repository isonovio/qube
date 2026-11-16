import type { BackupFile } from "../models/file.ts";
import { validateBackup } from "./validation.ts";

export async function encodeBackup(file: BackupFile): Promise<Blob> {
    return new Response(new Blob([JSON.stringify(file)]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
}

export async function decodeBackup(blob: Blob): Promise<BackupFile> {
    const text = await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).text();
    return validateBackup(JSON.parse(text));
}
