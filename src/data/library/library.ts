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

export function createLibrary(collections: () => LibraryCollections, ready: () => Promise<void>, storage: () => Promise<Storage>): Library {
    let session: Promise<Storage> | undefined;
    async function initialize(): Promise<void> {
        await ready();
        session ??= storage().catch((error) => {
            session = undefined;
            throw error;
        });
        await session;
    }
    return {
        ready: initialize,
        item: (key) => itemByKey(collections(), key),
        account: (key) => accountByKey(collections(), key),
        feed: (key) => feedByKey(collections(), key),
        async update(reconcile) {
            await initialize();
            return updateRecords(await session!, reconcile);
        },
    };
}
