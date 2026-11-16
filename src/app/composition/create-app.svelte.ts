import { libraryStorage } from "../services/storage/connection.ts";
import { integrationDefinitions } from "./integrations.ts";
import { createLibraryRegistry } from "../services/library/registry.ts";
import { createLibraryControl } from "../controls/library/control.svelte.ts";
import { createBackupControl } from "../controls/backup/control.svelte.ts";
import { startStorageNotifications } from "../services/storage/notifications.ts";
import { jobs } from "../services/jobs/state.svelte.ts";
import { createQueueModel } from "../presentation/queue/model.svelte.ts";
import { createSidebarModel } from "../presentation/sidebar/model.svelte.ts";
import { backupGroup } from "../presentation/header/backup.ts";
import { action } from "../contracts/controls.ts";
import type { DashboardModel } from "../contracts/dashboard.ts";

export function createApp(): DashboardModel {
    const integrations = integrationDefinitions.map((definition) => ({
        definition,
        runtime: definition.create(),
    }));
    const registry = createLibraryRegistry(integrationDefinitions.map((definition) => definition.library));
    const library = createLibraryControl(registry, integrations);
    const backup = createBackupControl();
    const queue = createQueueModel(library, integrations);
    const sidebar = createSidebarModel(library, () => queue.selected, queue.select);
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
                backupGroup(backup),
                ...integrations.flatMap(({ runtime }) => runtime.controls()),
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
            for (const { runtime } of integrations) runtime.start();
        },
        dispose() {
            for (const { runtime } of integrations) runtime.dispose();
            queue.dispose();
            backup.dispose();
            library.dispose();
            stopNotifications?.();
        },
    };
}
