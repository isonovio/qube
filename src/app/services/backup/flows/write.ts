import type { DirectoryFiles } from "#src/data/filesystem/access.ts";
import type { Checkpoint } from "#src/app/services/backup/models/checkpoint.ts";
import type { BackupPlan } from "#src/app/services/backup/models/plan.ts";
import { decodeSnapshot, encodeSnapshot } from "#src/data/snapshot/format/codec.ts";

export interface BackupWriteAccess {
    files: DirectoryFiles;
    save(checkpoint: Checkpoint): Promise<void>;
}

export async function validatePrevious(files: DirectoryFiles, previous: Checkpoint | null, chainId: string): Promise<void> {
    if (!previous) return;
    const head = await decodeSnapshot(await files.read(previous.filename));
    if (head.checksum !== previous.checksum || head.payload.chainId !== chainId || head.payload.sequence !== previous.sequence) {
        throw new Error("The last backup file has changed. Choose a new backup folder to start a new set.");
    }
}

export async function writeBackup(access: BackupWriteAccess, plan: BackupPlan): Promise<Checkpoint> {
    const { file, checkpoint } = plan;
    await access.files.write(checkpoint.filename, await encodeSnapshot(file));
    const verified = await decodeSnapshot(await access.files.read(checkpoint.filename));
    if (verified.checksum !== file.checksum) throw new Error("The written backup could not be verified.");
    await access.save(checkpoint);
    return checkpoint;
}
