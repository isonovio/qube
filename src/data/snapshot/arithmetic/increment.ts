import { checksum } from "#src/data/snapshot/format/checksum.ts";
import { type SnapshotFile, type SnapshotHead, type SnapshotResult, snapshotVersion } from "#src/data/snapshot/models/file.ts";
import { recordKey, type SnapshotRecord } from "#src/data/snapshot/models/record.ts";

export function createIncrement(records: SnapshotRecord[], deleted: string[], previous: SnapshotHead, now: number): SnapshotResult | null {
    const hashes = { ...previous.hashes };
    const changed: SnapshotRecord[] = [];
    const removed: string[] = [];
    const seen = new Set<string>();
    for (const record of records) {
        const key = recordKey(record);
        if (seen.has(key)) throw new Error("Duplicate record in backup delta.");
        seen.add(key);
        const hash = checksum(record.value);
        if (hash !== hashes[key]) {
            hashes[key] = hash;
            changed.push(record);
        }
    }
    for (const key of new Set(deleted)) {
        if (seen.has(key)) throw new Error("Backup delta both saves and deletes a record.");
        if (Object.hasOwn(hashes, key)) {
            delete hashes[key];
            removed.push(key);
        }
    }
    if (!changed.length && !removed.length) return null;
    const payload: SnapshotFile["payload"] = {
        format: "qube-backup",
        version: snapshotVersion,
        chainId: previous.chainId,
        sequence: previous.sequence + 1,
        createdAt: now,
        kind: "increment",
        previousChecksum: previous.checksum,
        records: changed,
        deleted: removed,
    };
    const file = { payload, checksum: checksum(payload) };
    return { file, hashes };
}
