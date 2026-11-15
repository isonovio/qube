import type { ItemRecord, FeedRecord } from "../storage/access.ts";
import type { FeedUserState } from "./feed.ts";
import type { LibraryItem, LibraryFeed } from "./library.ts";

export interface DataProvider {
    id: string;
    acceptsItem(record: ItemRecord): boolean;
    acceptsFeed(record: FeedRecord): boolean;
    projectItem(record: ItemRecord): LibraryItem;
    projectFeed(record: FeedRecord, status: FeedUserState): LibraryFeed;
}

export interface DataRegistry {
    projectItem(record: ItemRecord): LibraryItem;
    projectFeed(record: FeedRecord, status: FeedUserState): LibraryFeed;
}

export function createDataRegistry(
    providers: readonly DataProvider[],
): DataRegistry {
    return {
        projectItem(record) {
            const provider = providers.find((provider) =>
                provider.acceptsItem(record),
            );
            if (!provider)
                throw new Error(
                    "Unsupported saved item. Its data has not been changed.",
                );
            return provider.projectItem(record);
        },
        projectFeed(record, status) {
            const provider = providers.find((provider) =>
                provider.acceptsFeed(record),
            );
            if (!provider)
                throw new Error(
                    "Unsupported saved feed. Its data has not been changed.",
                );
            return provider.projectFeed(record, status);
        },
    };
}
