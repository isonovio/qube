import { action, type ControlGroup } from "#src/app/contracts/controls.ts";
import { createBackupControl } from "#src/app/controls/backup/control.svelte.ts";
import { createCategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import { createExportControl } from "#src/app/controls/export/control.svelte.ts";
import { watchActiveFeed } from "#src/app/controls/feeds/active.svelte.ts";
import { createFeedControls } from "#src/app/controls/feeds/preferences.svelte.ts";
import { createItemControls } from "#src/app/controls/items/state.svelte.ts";
import { createMetadataControl } from "#src/app/controls/metadata/control.ts";
import { createRestoreControl } from "#src/app/controls/restore/control.svelte.ts";
import { backupGroup } from "#src/app/presentation/header/backup.ts";
import { snapshotGroup } from "#src/app/presentation/header/snapshot.ts";
import { createQueueController, type QueueViewModel } from "#src/app/presentation/queue/controller.svelte.ts";
import { createSidebarViewModel, type SidebarViewModel } from "#src/app/presentation/sidebar/model.svelte.ts";
import { selectBackupRecovery } from "#src/app/services/backup/recovery.ts";
import { createSnapshotExport } from "#src/app/services/export/snapshot.ts";
import { type ActiveJob, createJobs } from "#src/app/services/jobs/state.svelte.ts";
import { createLibraryRegistry } from "#src/app/services/library/registry.ts";
import { createLibraryService } from "#src/app/services/library/state.svelte.ts";
import { isRunning } from "#src/app/services/operations/operation.svelte.ts";
import { selectSnapshotRestore } from "#src/app/services/restore/snapshot.ts";
import { createStorageConnection } from "#src/app/services/storage/connection.ts";

import { integrationDefinitions } from "./integrations.ts";

export interface DashboardController {
    header: readonly ControlGroup[];
    jobs: readonly ActiveJob[];
    sidebar: SidebarViewModel;
    queue: QueueViewModel;
    start(): void;
    dispose(): void;
}

export function createApp(): DashboardController {
    const jobs = createJobs();
    const connection = createStorageConnection(integrationDefinitions.flatMap((definition) => (definition.recordMigration ? [definition.recordMigration] : [])));
    const registry = createLibraryRegistry(integrationDefinitions.map((definition) => definition.library));
    const library = createLibraryService(registry, connection, jobs);
    const integrations = integrationDefinitions.map((definition) => definition.create(library.data, jobs));
    const items = createItemControls(library.data);
    const feeds = createFeedControls(library.data);
    const metadata = createMetadataControl(library.data, registry, integrations, jobs);
    const backup = createBackupControl(connection, jobs);
    const snapshotExport = createExportControl(jobs, async () => createSnapshotExport(await connection.storage()));
    const validators = integrationDefinitions.map((definition) => definition.snapshotValidator);
    const snapshotRestore = createRestoreControl(
        jobs,
        () => selectSnapshotRestore(connection.storage, validators),
        () => window.location.reload(),
    );
    const backupRecovery = createRestoreControl(
        jobs,
        () => selectBackupRecovery(connection.storage, validators),
        () => window.location.reload(),
        "backup-recovery",
    );
    const queueCategories = createCategoryControl(
        library.data,
        () => library.categories,
        () => isRunning(feeds.category),
    );
    const sidebarCategories = createCategoryControl(
        library.data,
        () => library.categories,
        () => false,
    );
    const queue = createQueueController(library, items, feeds, queueCategories, metadata, integrations);
    const stopActiveFeed = watchActiveFeed(() => queue.activeFeed, integrations);
    const sidebar = createSidebarViewModel(library, sidebarCategories, () => queue.selected, queue.select);
    return {
        get header() {
            return [
                {
                    id: "library",
                    title: "Library",
                    controls: [
                        action(
                            "refresh",
                            "Refresh",
                            async () => {
                                await library.refresh().catch(() => {});
                            },
                            !library.loading,
                        ),
                    ],
                },
                backupGroup(backup, backupRecovery),
                snapshotGroup(snapshotExport, snapshotRestore),
                ...integrations.flatMap((runtime) => runtime.controls()),
            ];
        },
        get jobs() {
            return jobs.active;
        },
        sidebar,
        queue: queue.model,
        start() {
            connection.start();
            void library.refresh().catch(() => {});
            backup.start();
            queue.start();
            for (const runtime of integrations) runtime.start();
        },
        dispose() {
            stopActiveFeed();
            metadata.dispose();
            for (const runtime of integrations) runtime.dispose();
            queue.dispose();
            backup.dispose();
            snapshotExport.dispose();
            snapshotRestore.dispose();
            backupRecovery.dispose();
            library.dispose();
            connection.dispose();
        },
    };
}
