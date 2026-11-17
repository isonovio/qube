import { itemKey } from "../../../data/models/item.ts";
import type { LibraryRegistry } from "../../contracts/library-provider.ts";
import type { IntegrationRuntime } from "../../contracts/integration.ts";
import type { MetadataControl } from "../../contracts/metadata.ts";
import { createMetadataQueue } from "../../services/metadata/queue.ts";
import { libraryStorage } from "../../services/storage/connection.ts";
import { setJob } from "../../services/jobs/state.svelte.ts";

export function createMetadataControl(registry: LibraryRegistry, integrations: readonly Pick<IntegrationRuntime, "id" | "needsMetadata" | "loadMetadata">[]): MetadataControl {
    let destroyed = false;
    const ensureMetadata = createMetadataQueue(async (record) => {
        if (destroyed) return;
        const storage = await libraryStorage();
        const current = await storage.read((access) => access.loadItemRecord(itemKey(record.identity)));
        if (!current) return;
        const integration = integrations.find((runtime) => runtime.id === current.identity.integration);
        if (!integration || !integration.needsMetadata(current)) return;
        setJob("details", {
            label: `Load details: ${registry.projectItem(current).metadata.title}`,
        });
        try {
            await integration.loadMetadata(storage, current);
        } finally {
            setJob("details", null);
        }
    });
    return {
        ensure: ensureMetadata,
        dispose() {
            destroyed = true;
            setJob("details", null);
        },
    };
}
