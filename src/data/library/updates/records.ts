import type { Storage, WriteAccess } from "../access.ts";
import type { AccountIdentity, AppAccountRecord } from "../../models/account.ts";
import { accountKey } from "../../models/account.ts";
import { feedKey, type AppFeedRecord } from "../../models/feed.ts";
import { itemKey, type AppItemRecord } from "../../models/item.ts";
import { saveFeedMetadata } from "./feed.ts";
import { saveItemWithAccess, type ItemUpdate } from "./item.ts";

export interface RecordUpdates {
    accounts(): Promise<AppAccountRecord[]>;
    item<R extends AppItemRecord>(id: string, reconcile: (previous: AppItemRecord | null) => R | Promise<R>): Promise<R>;
    feed(id: string, reconcile: (previous: AppFeedRecord | null) => AppFeedRecord | Promise<AppFeedRecord>): Promise<AppFeedRecord>;
    account(identity: AccountIdentity, reconcile: (previous: AppAccountRecord | null) => AppAccountRecord | Promise<AppAccountRecord>): Promise<AppAccountRecord>;
    itemMetadata(id: string, reconcile: (metadata: unknown, status: AppItemRecord["status"] | null) => ItemUpdate): Promise<AppItemRecord>;
    feedMetadata(feed: Pick<AppFeedRecord, "identity" | "metadata">, fetchedAt: number, onlyMissing?: boolean): Promise<void>;
}

// Callbacks run inside one transaction: finish API requests before invoking update.
export interface LibraryWriter {
    update<T>(reconcile: (records: RecordUpdates) => Promise<T>): Promise<T>;
}

export function updateRecords<T>(storage: Storage, reconcile: (records: RecordUpdates) => Promise<T>): Promise<T> {
    return storage.write((access) => reconcile(recordUpdates(access)));
}

function recordUpdates(access: WriteAccess): RecordUpdates {
    return {
        accounts: () => access.loadAccountRecords(),
        async item(id, reconcile) {
            const record = await reconcile(await access.loadItemRecord(id));
            if (itemKey(record.identity) !== id) throw new Error("Reconciliation changed item identity.");
            await access.saveItemRecord(record);
            return record;
        },
        async feed(id, reconcile) {
            const record = await reconcile(await access.loadFeed(id));
            if (feedKey(record.identity) !== id) throw new Error("Reconciliation changed feed identity.");
            await access.saveFeed(record);
            return record;
        },
        async account(identity, reconcile) {
            const record = await reconcile(await access.loadAccountRecord(identity));
            if (accountKey(record.identity) !== accountKey(identity)) throw new Error("Reconciliation changed account identity.");
            await access.saveAccountRecord(record);
            return record;
        },
        itemMetadata: (id, reconcile) => saveItemWithAccess(access, id, reconcile),
        async feedMetadata(feed, fetchedAt, onlyMissing = false) {
            if (!onlyMissing || !(await access.loadFeed(feedKey(feed.identity)))) await saveFeedMetadata(access, feed, fetchedAt);
        },
    };
}
