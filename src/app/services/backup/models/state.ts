import type { DirectoryHandle } from "../../../../data/filesystem/directory.ts";
import type { Checkpoint } from "./checkpoint.ts";

export type BackupState = {
    directory: DirectoryHandle;
    chainId: string;
    checkpoint: Checkpoint | null;
    lastSavedAt: number | null;
};
