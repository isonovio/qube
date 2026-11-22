import { action } from "#src/app/contracts/controls.ts";
import type { DashboardController } from "#src/app/contracts/dashboard.ts";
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
import { createQueueController } from "#src/app/presentation/queue/controller.svelte.ts";
import { createSidebarViewModel } from "#src/app/presentation/sidebar/model.svelte.ts";
import { selectBackupRecovery } from "#src/app/services/backup/recovery.ts";
import { createSnapshotExport } from "#src/app/services/export/snapshot.ts";
import { jobs } from "#src/app/services/jobs/state.svelte.ts";
import { createLibraryRegistry } from "#src/app/services/library/registry.ts";
import { createLibraryService } from "#src/app/services/library/state.svelte.ts";
import { selectSnapshotRestore } from "#src/app/services/restore/snapshot.ts";
import { configureRecordMigrations, libraryStorage } from "#src/app/services/storage/connection.ts";
import { startStorageNotifications } from "#src/app/services/storage/notifications.ts";

import { integrationDefinitions } from "./integrations.ts";

export function createApp(): DashboardController {
    configureRecordMigrations(integrationDefinitions.flatMap((definition) => (definition.recordMigration ? [definition.recordMigration] : [])));
    const registry = createLibraryRegistry(integrationDefinitions.map((definition) => definition.library));
    const library = createLibraryService(registry);
    const integrations = integrationDefinitions.map((definition) => definition.create(library.data));
    const items = createItemControls(library.data);
    const feeds = createFeedControls(library.data);
    const metadata = createMetadataControl(library.data, registry, integrations);
    const backup = createBackupControl();
    const snapshotExport = createExportControl(async () => createSnapshotExport(await libraryStorage()));
    const validators = integrationDefinitions.map((definition) => definition.snapshotValidator);
    const snapshotRestore = createRestoreControl(
        () => selectSnapshotRestore(libraryStorage, validators),
        () => window.location.reload(),
    );
    const backupRecovery = createRestoreControl(
        () => selectBackupRecovery(libraryStorage, validators),
        () => window.location.reload(),
        "backup-recovery",
    );
    const queueCategories = createCategoryControl(
        library.data,
        () => library.categories,
        () => feeds.savingCategory,
    );
    const sidebarCategories = createCategoryControl(
        library.data,
        () => library.categories,
        () => false,
    );
    const queue = createQueueController(library, items, feeds, queueCategories, metadata, integrations);
    const stopActiveFeed = watchActiveFeed(() => queue.activeFeed, integrations);
    const sidebar = createSidebarViewModel(library, sidebarCategories, () => queue.selected, queue.select);
    let stopNotifications: (() => void) | undefined;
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
            return Object.entries(jobs).map(([id, job]) => ({ id, ...job }));
        },
        sidebar,
        queue: queue.model,
        start() {
            stopNotifications = startStorageNotifications(libraryStorage);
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
            stopNotifications?.();
        },
    };
}
