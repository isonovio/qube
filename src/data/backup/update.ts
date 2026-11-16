import type { Storage } from "../storage/access.ts";
import type { BackupFiles } from "./access.ts";
import { snapshotRecords } from "./capture.ts";
import { writeBackup } from "./engine.ts";
import { backupDay, type Checkpoint } from "./format.ts";
import type { BackupPlan, PlanRequest } from "./planner.ts";
import type { createBackupQueue } from "./queue.ts";

export interface BackupUpdateAccess {
    storage: Pick<Storage, "snapshot" | "revision">;
    queue: ReturnType<typeof createBackupQueue>;
    files(): Promise<BackupFiles>;
    prepare(input: PlanRequest): Promise<BackupPlan>;
    save(checkpoint: Checkpoint): Promise<void>;
}

export async function updateBackup(access: BackupUpdateAccess, previous: Checkpoint | null, chainId: string, now: number): Promise<Checkpoint | null> {
    const generation = access.queue.generation;
    let revision = await access.storage.revision();
    if (access.queue.revision !== null && previous?.libraryRevision !== undefined && previous.libraryRevision >= access.queue.revision && previous.libraryRevision <= revision) {
        access.queue.acknowledge(previous.libraryRevision, previous.checksum, generation);
    }
    const batch = access.queue.batch(revision, previous?.checksum ?? null);
    const snapshot = !batch || !previous || previous.snapshotDay !== backupDay(now);
    if (!snapshot && !batch.records.length && !batch.deleted.length) {
        access.queue.acknowledge(revision, previous.checksum, generation);
        return previous;
    }
    const files = await access.files();
    const checkpoint = await writeBackup(
        {
            files,
            capture: async () => {
                if (!snapshot) return batch!.records;
                const library = await access.storage.snapshot();
                revision = library.revision;
                return snapshotRecords(library);
            },
            prepare: async (records, previous, chainId, now) => {
                const plan = await access.prepare({ records, deleted: snapshot ? undefined : batch!.deleted, forceSnapshot: snapshot, previous, chainId, now });
                return plan ? { ...plan, checkpoint: { ...plan.checkpoint, libraryRevision: revision } } : null;
            },
            save: access.save,
        },
        previous,
        chainId,
        now,
    );
    access.queue.acknowledge(revision, checkpoint?.checksum ?? null, generation);
    return checkpoint;
}
