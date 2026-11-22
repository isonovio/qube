import type { DirectoryFiles } from "#src/data/filesystem/access.ts";

import { openBackupFiles } from "./directory.ts";
import { clearBackupState, loadBackupState, saveBackupState } from "./indexeddb/state.ts";
import { backupLockName } from "./lock.ts";
import type { BackupPlanner } from "./models/plan.ts";
import type { BackupState } from "./models/state.ts";
import { createBackupPlanner } from "./worker/client.ts";

// Everything the backup service reaches outside the library: its saved connection, the folder, the planning worker and the cross-tab lock.
export interface BackupEnvironment {
    readonly state: {
        load(): Promise<BackupState | null>;
        save(state: BackupState): Promise<void>;
        clear(): Promise<void>;
    };
    files(directory: FileSystemDirectoryHandle): Promise<DirectoryFiles>;
    planner(): BackupPlanner & { stop(): void };
    // Runs work while no other tab or folder action is touching the backup.
    exclusive<T>(work: () => Promise<T>): Promise<T>;
}

export const browserBackupEnvironment: BackupEnvironment = {
    state: { load: loadBackupState, save: saveBackupState, clear: clearBackupState },
    files: openBackupFiles,
    planner: createBackupPlanner,
    // The lock resolves with whatever work resolves with; its typing wraps that in a second promise.
    exclusive: <T>(work: () => Promise<T>) => navigator.locks.request(backupLockName, work) as Promise<T>,
};
