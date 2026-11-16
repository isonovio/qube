import type { ItemRecord, FeedRecord } from "../storage/access.ts";
import type { FeedUserState } from "./feed.ts";
import type { ItemView, LibraryFeed } from "./library.ts";

export interface DataProvider {
    id: string;
    item(record: ItemRecord): ItemView;
    acceptsFeed(record: FeedRecord): boolean;
    projectFeed(record: FeedRecord, status: FeedUserState): LibraryFeed;
}

export interface DataRegistry {
    item(record: ItemRecord): ItemView;
    projectFeed(record: FeedRecord, status: FeedUserState): LibraryFeed;
}

export function createDataRegistry(providers: readonly DataProvider[]): DataRegistry {
    return {
        item(record) {
            const provider = providers.find((provider) => provider.id === record.identity.integration);
            if (!provider) throw new Error("Unsupported saved item. Its data has not been changed.");
            return provider.item(record);
        },
        projectFeed(record, status) {
            const provider = providers.find((provider) => provider.acceptsFeed(record));
            if (!provider) throw new Error("Unsupported saved feed. Its data has not been changed.");
            return provider.projectFeed(record, status);
        },
    };
}
