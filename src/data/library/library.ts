import { itemById } from "./queries/items.ts";
import { feedById } from "./queries/feeds.ts";
import { accountByIdentity } from "./queries/accounts.ts";
import type { AppItemRecord } from "../models/item.ts";
import type { AccountIdentity, AppAccountRecord } from "../models/account.ts";
import type { AppFeedRecord } from "../models/feed.ts";
import type { LibraryCollections } from "./collections.ts";
import type { Storage } from "./access.ts";
import { updateRecords, type LibraryWriter } from "./updates/records.ts";

export interface Library extends LibraryWriter {
    ready(): Promise<void>;
    item(id: string): AppItemRecord | null;
    account(identity: AccountIdentity): AppAccountRecord | null;
    feed(id: string): AppFeedRecord | null;
}

export function createLibrary(collections: () => LibraryCollections, ready: () => Promise<void>, storage: () => Promise<Storage>): Library {
    return {
        ready,
        item: (id) => itemById(collections(), id),
        account: (identity) => accountByIdentity(collections(), identity),
        feed: (id) => feedById(collections(), id),
        async update(reconcile) {
            await ready();
            return updateRecords(await storage(), reconcile);
        },
    };
}
