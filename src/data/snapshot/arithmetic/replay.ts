import { checksum } from "#src/data/snapshot/format/checksum.ts";
import type { SnapshotFile } from "#src/data/snapshot/models/file.ts";
import { recordKey, type SnapshotRecord } from "#src/data/snapshot/models/record.ts";

export function replayChain(files: SnapshotFile[]): SnapshotRecord[] {
    const records = new Map<string, SnapshotRecord>();
    let previous: SnapshotFile | undefined;
    for (const file of files) {
        const payload = file.payload;
        if (file.checksum !== checksum(payload)) throw new Error("Backup checksum does not match.");
        if (!previous) {
            if (payload.kind !== "snapshot" || payload.previousChecksum !== null) throw new Error("Restoration must start with a snapshot.");
        } else if (
            payload.chainId !== previous.payload.chainId ||
            payload.sequence !== previous.payload.sequence + 1 ||
            payload.kind !== "increment" ||
            payload.previousChecksum !== previous.checksum
        ) {
            throw new Error("Backup chain has a missing or unrelated file.");
        }
        for (const key of payload.deleted) records.delete(key);
        for (const record of payload.records) records.set(recordKey(record), record);
        previous = file;
    }
    if (!previous) throw new Error("No backup snapshot found.");
    return [...records.values()];
}
