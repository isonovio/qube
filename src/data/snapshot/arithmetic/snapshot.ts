import { recordKey, type SnapshotRecord } from "../models/record.ts";
import { snapshotVersion, type SnapshotFile, type SnapshotResult } from "../models/file.ts";
import { checksum } from "../format/checksum.ts";

export function createSnapshot(records: SnapshotRecord[], chainId: string, sequence: number, now: number): SnapshotResult {
    const hashes: Record<string, string> = {};
    for (const record of records) {
        const key = recordKey(record);
        if (Object.hasOwn(hashes, key)) throw new Error("Duplicate record in backup.");
        hashes[key] = checksum(record.value);
    }
    const payload: SnapshotFile["payload"] = {
        format: "qube-backup",
        version: snapshotVersion,
        chainId,
        sequence: sequence,
        createdAt: now,
        kind: "snapshot",
        previousChecksum: null,
        records,
        deleted: [],
    };
    const file = { payload, checksum: checksum(payload) };
    return { file, hashes };
}
