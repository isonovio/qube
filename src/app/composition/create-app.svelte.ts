import { selectBackupRecovery } from "../services/backup/recovery.ts";
import { createRestoreControl } from "../controls/restore/control.svelte.ts";
import { selectSnapshotRestore } from "../services/restore/snapshot.ts";
import { createExportControl } from "../controls/export/control.svelte.ts";
import { createSnapshotExport } from "../services/export/snapshot.ts";
import { snapshotGroup } from "../presentation/header/snapshot.ts";
import { createCategoryControl } from "../controls/categories/control.svelte.ts";
import { libraryStorage, configureRecordMigrations } from "../services/storage/connection.ts";
import { integrationDefinitions } from "./integrations.ts";
import { createLibraryRegistry } from "../services/library/registry.ts";
import { createLibraryService } from "../services/library/state.svelte.ts";
import { createItemControls } from "../controls/items/state.svelte.ts";
import { createFeedControls } from "../controls/feeds/preferences.svelte.ts";
import { createMetadataControl } from "../controls/metadata/control.ts";
import { watchActiveFeed } from "../controls/feeds/active.svelte.ts";
import { createBackupControl } from "../controls/backup/control.svelte.ts";
import { startStorageNotifications } from "../services/storage/notifications.ts";
import { jobs } from "../services/jobs/state.svelte.ts";
import { createQueueController } from "../presentation/queue/controller.svelte.ts";
import { createSidebarViewModel } from "../presentation/sidebar/model.svelte.ts";
import { backupGroup } from "../presentation/header/backup.ts";
import { action } from "../contracts/controls.ts";
import type { DashboardController } from "../contracts/dashboard.ts";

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
