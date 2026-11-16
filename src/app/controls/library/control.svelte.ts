import { itemKey } from "../../../data/models/item.ts";
import type { LibraryRegistry } from "../../contracts/library-provider.ts";
import type { IntegrationDefinition, IntegrationRuntime } from "../../contracts/integration.ts";
import { createLibraryService } from "../../services/library/state.svelte.ts";
import { createItemControls } from "../items/state.svelte.ts";
import { createFeedControls } from "../feeds/preferences.svelte.ts";
import { createMetadataQueue } from "../../services/metadata/queue.ts";
import { libraryStorage } from "../../services/storage/connection.ts";
import { setJob } from "../../services/jobs/state.svelte.ts";

export function createLibraryControl(
    registry: LibraryRegistry,
    integrations: readonly {
        definition: IntegrationDefinition;
        runtime: IntegrationRuntime;
    }[],
) {
    const library = createLibraryService(registry);
    const items = createItemControls();
    const feeds = createFeedControls();
    let destroyed = false;
    const ensureMetadata = createMetadataQueue(async (record) => {
        if (destroyed) return;
        const storage = await libraryStorage();
        const current = await storage.read((access) => access.loadItemRecord(itemKey(record.identity)));
        if (!current) return;
        const integration = integrations.find(({ definition }) => definition.library.id === current.identity.integration);
        if (!integration || !integration.runtime.needsMetadata(current)) return;
        setJob("details", {
            label: `Load details: ${registry.item(current).metadata.title}`,
        });
        try {
            await integration.runtime.loadMetadata(storage, current);
        } finally {
            setJob("details", null);
        }
    });
    return {
        refresh: library.refresh,
        update: items.update,
        updateMany: items.updateMany,
        assignPriority: feeds.assignPriority,
        assignCategory: feeds.assignCategory,
        ensureMetadata,
        dispose(): void {
            destroyed = true;
            library.dispose();
            setJob("details", null);
        },
        get items() {
            return library.items;
        },
        get feeds() {
            return library.feeds;
        },
        get categories() {
            return library.categories;
        },
        get loading() {
            return library.loading;
        },
        get error() {
            return items.error || feeds.error || library.error;
        },
        get pending() {
            return items.pending;
        },
        get savingPriority() {
            return feeds.savingPriority;
        },
        get savingCategory() {
            return feeds.savingCategory;
        },
    };
}
