import type { LibraryProvider } from "#src/app/contracts/integration.ts";
import type { FeedView, ItemView } from "#src/app/contracts/library.ts";
import type { AppFeedRecord } from "#src/data/models/feed.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";

export interface LibraryRegistry {
    projectItem(record: AppItemRecord): ItemView;
    projectFeed(record: AppFeedRecord): FeedView;
}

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
            const { identity, metadata, status } = record;
            return {
                identity: { integration: identity.integration, id: identity.id },
                metadata: { name: metadata.name, url: metadata.url, thumbnailUrl: metadata.thumbnailUrl },
                status: {
                    followed: status.followed,
                    priority: status.priority,
                    categoryId: status.categoryId,
                    itemsLoadState: provider.feedLoadState(record),
                },
            };
        },
    };
}
