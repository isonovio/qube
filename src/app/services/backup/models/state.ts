import type { Checkpoint } from "./checkpoint.ts";

export type BackupState = {
    directory: FileSystemDirectoryHandle;
    chainId: string;
    checkpoint: Checkpoint | null;
    lastSavedAt: number | null;
};
