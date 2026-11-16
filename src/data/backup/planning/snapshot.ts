import { recordKey, type BackupRecord } from "../models/record.ts";
import { backupDay, type Checkpoint } from "../models/checkpoint.ts";
import type { BackupFile } from "../models/file.ts";
import type { BackupPlan } from "../models/plan.ts";
import { checksum } from "../format/checksum.ts";
import { filename } from "../format/filename.ts";

export function prepareSnapshot(records: BackupRecord[], previous: Checkpoint | null, chainId: string, now: number): BackupPlan {
    const hashes: Record<string, string> = {};
    for (const record of records) {
        const key = recordKey(record);
        if (Object.hasOwn(hashes, key)) throw new Error("Duplicate record in backup.");
        hashes[key] = checksum(record.value);
    }
    const payload: BackupFile["payload"] = {
        format: "qube-backup",
        version: 5,
        chainId,
        sequence: (previous?.sequence ?? 0) + 1,
        createdAt: now,
        kind: "snapshot",
        previousChecksum: null,
        records,
        deleted: [],
    };
    const file = { payload, checksum: checksum(payload) };
    return {
        file,
        checkpoint: {
            chainId,
            sequence: payload.sequence,
            checksum: file.checksum,
            filename: filename(payload),
            snapshotSequence: payload.sequence,
            snapshotDay: backupDay(now),
            hashes,
        },
    };
}
