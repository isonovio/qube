import type { Storage, WriteAccess } from "#src/data/library/access.ts";
import type { AccountIdentity, AppAccountRecord } from "#src/data/models/account.ts";
import { accountKey } from "#src/data/models/account.ts";
import { type AppFeedRecord, feedKey } from "#src/data/models/feed.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";
import { type AppItemRecord, itemKey } from "#src/data/models/item.ts";

import { saveFeedMetadata } from "./feed.ts";

export interface RecordUpdates {
    feeds(): Promise<AppFeedRecord[]>;
    categories(): Promise<FeedCategory[]>;
    category(id: string, reconcile: (previous: FeedCategory | null) => FeedCategory | null | Promise<FeedCategory | null>): Promise<FeedCategory | null>;
    accounts(): Promise<AppAccountRecord[]>;
    item<R extends AppItemRecord>(id: string, reconcile: (previous: AppItemRecord | null) => R | Promise<R>): Promise<R>;
    feed(id: string, reconcile: (previous: AppFeedRecord | null) => AppFeedRecord | Promise<AppFeedRecord>): Promise<AppFeedRecord>;
    account(identity: AccountIdentity, reconcile: (previous: AppAccountRecord | null) => AppAccountRecord | Promise<AppAccountRecord>): Promise<AppAccountRecord>;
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
        feeds: () => access.loadFeeds(),
        categories: () => access.loadCategories(),
        async category(id, reconcile) {
            const category = await reconcile(await access.loadCategory(id));
            if (category) {
                if (category.id !== id) throw new Error("Reconciliation changed category identity.");
                await access.saveCategory(category);
            } else await access.removeCategory(id);
            return category;
        },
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
        async feedMetadata(feed, fetchedAt, onlyMissing = false) {
            if (!onlyMissing || !(await access.loadFeed(feedKey(feed.identity)))) await saveFeedMetadata(access, feed, fetchedAt);
        },
    };
}
