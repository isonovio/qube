import type { DirectoryHandle } from "../../../data/filesystem/directory.ts";
import type { BackupState } from "./models/state.ts";
import { openBackupFiles } from "./directory.ts";
import { validatePrevious } from "./flows/write.ts";
import { isMissingBackupEntry } from "./errors.ts";

export async function prepareBackupDirectory(directory: DirectoryHandle, previous: BackupState | null): Promise<BackupState> {
    const files = await openBackupFiles(directory);
    if (previous) {
        try {
            if (await directory.isSameEntry(previous.directory)) {
                await validatePrevious(files, previous.checkpoint, previous.chainId);
                return { ...previous, directory };
            }
        } catch (cause) {
            // Explicit folder selection can replace a deleted destination or missing checkpoint.
            if (!isMissingBackupEntry(cause)) throw cause;
        }
    }
    return { directory, chainId: crypto.randomUUID(), checkpoint: null, lastSavedAt: null };
}
