import type { SnapshotRecord } from "../../../../data/snapshot/models/record.ts";
import { backupDay, type Checkpoint } from "../models/checkpoint.ts";
import type { BackupPlan } from "../models/plan.ts";
import { createSnapshot } from "../../../../data/snapshot/arithmetic/snapshot.ts";
import { filename } from "../../../../data/snapshot/format/filename.ts";

export function prepareSnapshot(records: SnapshotRecord[], previous: Checkpoint | null, chainId: string, now: number): BackupPlan {
    const { file, hashes } = createSnapshot(records, chainId, (previous?.sequence ?? 0) + 1, now);
    const payload = file.payload;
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
