import type { BackupFiles } from "../access.ts";
import type { Checkpoint } from "../models/checkpoint.ts";
import type { BackupPlan } from "../models/plan.ts";
import { decodeBackup, encodeBackup } from "../format/codec.ts";

export interface BackupWriteAccess {
    files: BackupFiles;
    save(checkpoint: Checkpoint): Promise<void>;
}

export async function validatePrevious(files: BackupFiles, previous: Checkpoint | null, chainId: string): Promise<void> {
    if (!previous) return;
    const head = await decodeBackup(await files.read(previous.filename));
    if (head.checksum !== previous.checksum || head.payload.chainId !== chainId || head.payload.sequence !== previous.sequence) {
        throw new Error("The last backup file has changed. Choose a new backup folder to start a new set.");
    }
}

export async function writeBackup(access: BackupWriteAccess, plan: BackupPlan): Promise<Checkpoint> {
    const { file, checkpoint } = plan;
    await access.files.write(checkpoint.filename, await encodeBackup(file));
    const verified = await decodeBackup(await access.files.read(checkpoint.filename));
    if (verified.checksum !== file.checksum) throw new Error("The written backup could not be verified.");
    await access.save(checkpoint);
    return checkpoint;
}
