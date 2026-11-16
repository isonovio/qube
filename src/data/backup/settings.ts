import type { BackupDirectory } from "./filesystem/directory.ts";
import type { Checkpoint } from "./format.ts";

export type BackupSettings = {
    directory: BackupDirectory;
    chainId: string;
    checkpoint: Checkpoint | null;
    lastSavedAt: number | null;
};
