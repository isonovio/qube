import type { LibraryProvider, LibraryRegistry } from "../../contracts/library-provider.ts";

export function createLibraryRegistry(providers: readonly LibraryProvider[]): LibraryRegistry {
    return {
        projectItem(record) {
            const provider = providers.find((provider) => provider.id === record.identity.integration);
            if (!provider) throw new Error("Unsupported saved item. Its data has not been changed.");
            return provider.projectItem(record);
        },
        projectFeed(record) {
            const provider = providers.find((provider) => provider.id === record.identity.integration);
            if (!provider) throw new Error("Unsupported saved feed. Its data has not been changed.");
            return provider.projectFeed(record);
        },
    };
}
