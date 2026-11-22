import type { Storage } from "#src/data/library/access.ts";
import { captureSnapshot } from "#src/data/snapshot/library/capture.ts";
import { createSnapshot } from "#src/data/snapshot/arithmetic/snapshot.ts";
import { encodeSnapshot } from "#src/data/snapshot/format/codec.ts";
import { filename } from "#src/data/snapshot/format/filename.ts";

export interface SnapshotExport {
    filename: string;
    data: Blob;
}

export async function createSnapshotExport(storage: Pick<Storage, "snapshot">): Promise<SnapshotExport> {
    const captured = await captureSnapshot(storage);
    const { file } = createSnapshot(captured.records, crypto.randomUUID(), 1, Date.now());
    return { filename: filename(file.payload), data: await encodeSnapshot(file) };
}
