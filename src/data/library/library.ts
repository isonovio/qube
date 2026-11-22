import type { AccountIdentity, AppAccountRecord } from "#src/data/models/account.ts";
import type { AppFeedRecord } from "#src/data/models/feed.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";

import type { Storage } from "./access.ts";
import type { LibraryCollections } from "./collections.ts";
import { accountByIdentity } from "./queries/accounts.ts";
import { feedById } from "./queries/feeds.ts";
import { itemById } from "./queries/items.ts";
import { type LibraryWriter, updateRecords } from "./updates/records.ts";

export interface Library extends LibraryWriter {
    ready(): Promise<void>;
    item(id: string): AppItemRecord | null;
    account(identity: AccountIdentity): AppAccountRecord | null;
    feed(id: string): AppFeedRecord | null;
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
        item: (id) => itemById(collections(), id),
        account: (identity) => accountByIdentity(collections(), identity),
        feed: (id) => feedById(collections(), id),
        async update(reconcile) {
            await initialize();
            return updateRecords(await session!, reconcile);
        },
    };
}
