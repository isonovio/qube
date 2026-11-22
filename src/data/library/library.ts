import type { AccountKey, AppAccountRecord } from "#src/data/models/account.ts";
import type { AppFeedRecord, FeedKey } from "#src/data/models/feed.ts";
import type { AppItemRecord, ItemKey } from "#src/data/models/item.ts";

import type { Storage } from "./access.ts";
import type { LibraryCollections } from "./collections.ts";
import { accountByKey } from "./queries/accounts.ts";
import { feedByKey } from "./queries/feeds.ts";
import { itemByKey } from "./queries/items.ts";
import { type LibraryWriter, updateRecords } from "./updates/records.ts";

export interface Library extends LibraryWriter {
    ready(): Promise<void>;
    item(key: ItemKey): AppItemRecord | null;
    account(key: AccountKey): AppAccountRecord | null;
    feed(key: FeedKey): AppFeedRecord | null;
}

// What a library reads from and writes through. The app's library service provides one; tests build one over a storage.
export interface LibrarySource {
    // The collections as last loaded. Reads are synchronous and never wait.
    readonly collections: LibraryCollections;
    // Resolves once the collections reflect every commit known so far.
    ready(): Promise<void>;
    // Opens the storage that writes go through.
    storage(): Promise<Storage>;
}

export function createLibrary(source: LibrarySource): Library {
    // The first storage that opens is kept for good: one opened later would belong to a newer generation,
    // and writes that started against the old library must not land in a replaced one.
    let session: Promise<Storage> | undefined;
    async function initialize(): Promise<void> {
        await source.ready();
        session ??= source.storage().catch((error) => {
            session = undefined;
            throw error;
        });
        await session;
    }
    return {
        ready: initialize,
        item: (key) => itemByKey(source.collections, key),
        account: (key) => accountByKey(source.collections, key),
        feed: (key) => feedByKey(source.collections, key),
        async update(reconcile) {
            await initialize();
            return updateRecords(await session!, reconcile);
        },
    };
}
