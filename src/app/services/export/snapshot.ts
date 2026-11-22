import type { Storage } from "../../../data/library/access.ts";
import { captureSnapshot } from "../../../data/snapshot/library/capture.ts";
import { createSnapshot } from "../../../data/snapshot/arithmetic/snapshot.ts";
import { encodeSnapshot } from "../../../data/snapshot/format/codec.ts";
import { filename } from "../../../data/snapshot/format/filename.ts";

export interface SnapshotExport {
    filename: string;
    data: Blob;
}

export async function createSnapshotExport(storage: Pick<Storage, "snapshot">): Promise<SnapshotExport> {
    const captured = await captureSnapshot(storage);
    const { file } = createSnapshot(captured.records, crypto.randomUUID(), 1, Date.now());
    return { filename: filename(file.payload), data: await encodeSnapshot(file) };
}
