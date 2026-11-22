import type { Checkpoint } from "#src/app/services/backup/models/checkpoint.ts";
import type { BackupPlan, PlanRequest } from "#src/app/services/backup/models/plan.ts";
import type { BackupState } from "#src/app/services/backup/models/state.ts";
import type { StorageConnection } from "#src/app/services/storage/connection.ts";
import { minute, second } from "#src/data/duration.ts";
import type { DirectoryFiles } from "#src/data/filesystem/access.ts";

import { type BackupEnvironment, browserBackupEnvironment } from "./environment.ts";
import { backupErrorMessage } from "./errors.ts";
import { removeOldBackups } from "./flows/prune.ts";
import { updateBackup } from "./flows/update.ts";
import type { BackupPlanner } from "./models/plan.ts";
import { createBackupQueue } from "./queue.ts";
import { prepareBackupDirectory } from "./selection.ts";

export type BackupStatus = {
    connection: { directory: FileSystemDirectoryHandle; lastSavedAt: number | null } | null;
    // Automatic backup runs only; folder actions the user starts are reported by the control.
    run: { phase: "idle" } | { phase: "running" } | { phase: "failed"; message: string };
};

export const disconnectedBackup: BackupStatus = { connection: null, run: { phase: "idle" } };

export async function selectBackupDirectory(directory: FileSystemDirectoryHandle, environment: BackupEnvironment = browserBackupEnvironment): Promise<void> {
    await environment.exclusive(async () => {
        await environment.state.save(await prepareBackupDirectory(directory, await environment.state.load()));
    });
}

export async function disconnectBackupDirectory(environment: BackupEnvironment = browserBackupEnvironment): Promise<void> {
    await environment.exclusive(environment.state.clear);
}

export async function clearOldBackups(environment: BackupEnvironment = browserBackupEnvironment): Promise<number> {
    return environment.exclusive(async () => {
        const saved = await environment.state.load();
        if (!saved?.checkpoint) throw new Error("Create a successful snapshot before removing old backups.");
        return removeOldBackups(await environment.files(saved.directory), saved.checkpoint);
    });
}

export interface BackupService {
    request(): void;
    disconnect(): Promise<void>;
    stop(): void;
}

export function startBackups(
    connection: Pick<StorageConnection, "storage" | "subscribe">,
    changed: (status: BackupStatus) => void,
    environment: BackupEnvironment = browserBackupEnvironment,
): BackupService {
    let planner: (BackupPlanner & { stop(): void }) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let status = disconnectedBackup;
    let stopped = false;
    let running = false;
    // Counts requests for a run, so a request that arrives during a run triggers another one afterwards.
    let requests = 0;
    const queue = createBackupQueue();

    function publish(update: Partial<BackupStatus>): void {
        status = { ...status, ...update };
        if (!stopped) changed(status);
    }

    function plan(request: PlanRequest): Promise<BackupPlan | null> {
        planner ??= environment.planner();
        return planner.prepare(request);
    }

    function openFiles(directory: FileSystemDirectoryHandle): Promise<DirectoryFiles> {
        publish({ run: { phase: "running" } });
        return environment.files(directory);
    }

    async function saveCheckpoint(saved: BackupState, checkpoint: Checkpoint, now: number): Promise<void> {
        await environment.state.save({ ...saved, checkpoint, lastSavedAt: now });
        publish({ connection: { directory: saved.directory, lastSavedAt: now } });
    }

    async function backUp(saved: BackupState): Promise<void> {
        const now = Date.now();
        publish({ connection: { directory: saved.directory, lastSavedAt: saved.lastSavedAt } });
        const access = {
            storage: await connection.storage(),
            queue,
            files: () => openFiles(saved.directory),
            prepare: plan,
            save: (checkpoint: Checkpoint) => saveCheckpoint(saved, checkpoint, now),
        };
        await updateBackup(access, saved.checkpoint, saved.chainId, now);
        publish({ run: { phase: "idle" } });
    }

    function forgetConnection(): void {
        publish(disconnectedBackup);
        queue.invalidate();
    }

    async function pass(): Promise<void> {
        if (stopped) return;
        const saved = await environment.state.load();
        if (saved) await backUp(saved);
        else forgetConnection();
    }

    function fail(cause: unknown): void {
        planner?.stop();
        planner = undefined;
        publish({ run: { phase: "failed", message: backupErrorMessage(cause, "Backup failed. Changes will be retried.") } });
    }

    async function run(): Promise<void> {
        if (stopped || running) return;
        running = true;
        const served = requests;
        try {
            await environment.exclusive(pass);
        } catch (cause) {
            fail(cause);
        } finally {
            running = false;
            if (requests !== served) schedule();
        }
    }

    function schedule(): void {
        if (stopped || timer !== undefined) return;
        timer = setTimeout(() => {
            timer = undefined;
            void run();
        }, second);
    }

    function request(): void {
        queue.invalidate();
        requests++;
        schedule();
    }

    const unsubscribe = connection.subscribe((update) => {
        queue.push(update);
        requests++;
        schedule();
    });
    const everyMinute = setInterval(() => void run(), minute);
    void run();

    return {
        request,
        async disconnect() {
            await disconnectBackupDirectory(environment);
            publish(disconnectedBackup);
            request();
        },
        stop() {
            stopped = true;
            unsubscribe();
            planner?.stop();
            clearInterval(everyMinute);
            if (timer !== undefined) clearTimeout(timer);
        },
    };
}
