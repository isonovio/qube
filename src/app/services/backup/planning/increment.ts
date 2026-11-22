import { backupDay, type Checkpoint } from "#src/app/services/backup/models/checkpoint.ts";
import type { BackupPlan } from "#src/app/services/backup/models/plan.ts";
import { createIncrement } from "#src/data/snapshot/arithmetic/increment.ts";
import { filename } from "#src/data/snapshot/format/filename.ts";
import type { SnapshotRecord } from "#src/data/snapshot/models/record.ts";

export function prepareIncrement(records: SnapshotRecord[], deleted: string[], previous: Checkpoint, chainId: string, now: number): BackupPlan | null {
    if (previous.chainId !== chainId || previous.snapshotDay !== backupDay(now)) throw new Error("A full snapshot is required.");
    const result = createIncrement(records, deleted, previous, now);
    if (!result) return null;
    const { file, hashes } = result;
    const payload = file.payload;
    return { file, checkpoint: { ...previous, sequence: payload.sequence, checksum: file.checksum, filename: filename(payload), hashes } };
}
