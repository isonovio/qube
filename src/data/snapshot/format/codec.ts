import type { SnapshotFile } from "#src/data/snapshot/models/file.ts";

import { validateSnapshotFile } from "./validation.ts";

export async function encodeSnapshot(file: SnapshotFile): Promise<Blob> {
    return new Response(new Blob([JSON.stringify(file)]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
}

export async function decodeSnapshot(blob: Blob): Promise<SnapshotFile> {
    const text = await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).text();
    return validateSnapshotFile(JSON.parse(text));
}
