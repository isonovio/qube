import type { BackupPlan } from "../models/plan.ts";
import { backupDay, type Checkpoint } from "../models/checkpoint.ts";
import { checksum } from "../format/checksum.ts";
import { filename } from "../format/filename.ts";
import { recordKey, type BackupRecord } from "../models/record.ts";
import { type BackupFile } from "../models/file.ts";

export function prepareIncrement(records: BackupRecord[], deleted: string[], previous: Checkpoint, chainId: string, now: number): BackupPlan | null {
    if (previous.chainId !== chainId || previous.snapshotDay !== backupDay(now)) throw new Error("A full snapshot is required.");
    const hashes = { ...previous.hashes };
    const changed: BackupRecord[] = [];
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
    const payload: BackupFile["payload"] = {
        format: "qube-backup",
        version: 6,
        chainId,
        sequence: previous.sequence + 1,
        createdAt: now,
        kind: "increment",
        previousChecksum: previous.checksum,
        records: changed,
        deleted: removed,
    };
    const file = { payload, checksum: checksum(payload) };
    return { file, checkpoint: { ...previous, sequence: payload.sequence, checksum: file.checksum, filename: filename(payload), hashes } };
}
