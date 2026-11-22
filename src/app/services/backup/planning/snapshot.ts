import { backupDay, type Checkpoint } from "#src/app/services/backup/models/checkpoint.ts";
import type { BackupPlan } from "#src/app/services/backup/models/plan.ts";
import { createSnapshot } from "#src/data/snapshot/arithmetic/snapshot.ts";
import { filename } from "#src/data/snapshot/format/filename.ts";
import type { SnapshotRecord } from "#src/data/snapshot/models/record.ts";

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
