import { backupDay, type Checkpoint } from "#src/app/services/backup/models/checkpoint.ts";
import type { BackupPlanner, PlanRequest } from "#src/app/services/backup/models/plan.ts";
import type { BackupQueue } from "#src/app/services/backup/queue.ts";
import type { DirectoryFiles } from "#src/data/filesystem/access.ts";
import type { Storage } from "#src/data/library/access.ts";
import { captureSnapshot } from "#src/data/snapshot/library/capture.ts";

import { validatePrevious, writeBackup } from "./write.ts";

export interface BackupUpdateAccess extends BackupPlanner {
    storage: Pick<Storage, "snapshot" | "revision">;
    queue: BackupQueue;
    files(): Promise<DirectoryFiles>;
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
    await validatePrevious(files, previous, chainId);
    let request: PlanRequest;
    if (snapshot) {
        const library = await captureSnapshot(access.storage);
        revision = library.revision;
        request = { kind: "snapshot", records: library.records, previous, chainId, now };
    } else {
        request = { kind: "increment", records: batch.records, deleted: batch.deleted, previous, chainId, now };
    }
    const plan = await access.prepare(request);
    const checkpoint = plan ? await writeBackup({ files, save: access.save }, { ...plan, checkpoint: { ...plan.checkpoint, libraryRevision: revision } }) : previous;
    access.queue.acknowledge(revision, checkpoint?.checksum ?? null, generation);
    return checkpoint;
}
