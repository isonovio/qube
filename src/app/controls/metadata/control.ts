import type { IntegrationRuntime } from "#src/app/contracts/integration.ts";
import type { Jobs } from "#src/app/services/jobs/state.svelte.ts";
import type { LibraryRegistry } from "#src/app/services/library/registry.ts";
import { createMetadataQueue } from "#src/app/services/metadata/queue.ts";
import type { Library } from "#src/data/library/library.ts";
import { type AppItemRecord, itemKey } from "#src/data/models/item.ts";

export interface MetadataControl {
    ensure(record: Pick<AppItemRecord, "identity">, retry?: boolean): Promise<void>;
    dispose(): void;
}

export function createMetadataControl(
    library: Library,
    registry: LibraryRegistry,
    integrations: readonly Pick<IntegrationRuntime, "id" | "needsMetadata" | "loadMetadata">[],
    jobs: Jobs,
): MetadataControl {
    let destroyed = false;
    const ensureMetadata = createMetadataQueue(async (record) => {
        if (destroyed) return;
        await library.ready();
        if (destroyed) return;
        const current = library.item(itemKey(record.identity));
        if (!current) return;
        const integration = integrations.find((runtime) => runtime.id === current.identity.integration);
        if (!integration || !integration.needsMetadata(current)) return;
        jobs.set("details", {
            label: `Load details: ${registry.projectItem(current).metadata.title}`,
        });
        try {
            await integration.loadMetadata(current);
        } finally {
            jobs.set("details", null);
        }
    });
    return {
        ensure: ensureMetadata,
        dispose() {
            destroyed = true;
            jobs.set("details", null);
        },
    };
}
