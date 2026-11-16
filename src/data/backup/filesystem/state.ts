import type { BackupDirectory } from "./directory.ts";
import type { Checkpoint } from "../models/checkpoint.ts";

export type BackupState = {
    directory: BackupDirectory;
    chainId: string;
    checkpoint: Checkpoint | null;
    lastSavedAt: number | null;
};
