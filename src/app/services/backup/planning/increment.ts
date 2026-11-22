import type { BackupPlan } from "../models/plan.ts";
import { backupDay, type Checkpoint } from "../models/checkpoint.ts";
import { createIncrement } from "../../../../data/snapshot/arithmetic/increment.ts";
import { filename } from "../../../../data/snapshot/format/filename.ts";
import type { SnapshotRecord } from "../../../../data/snapshot/models/record.ts";

export function prepareIncrement(records: SnapshotRecord[], deleted: string[], previous: Checkpoint, chainId: string, now: number): BackupPlan | null {
    if (previous.chainId !== chainId || previous.snapshotDay !== backupDay(now)) throw new Error("A full snapshot is required.");
    const result = createIncrement(records, deleted, previous, now);
    if (!result) return null;
    const { file, hashes } = result;
    const payload = file.payload;
    return { file, checkpoint: { ...previous, sequence: payload.sequence, checksum: file.checksum, filename: filename(payload), hashes } };
}
