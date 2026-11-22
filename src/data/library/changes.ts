import type { AppAccountRecord } from "#src/data/models/account.ts";
import type { AppFeedRecord } from "#src/data/models/feed.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";

export interface RecordChanges<T> {
    upserts: T[];
    deleted: string[];
}
export interface CommittedUpdate {
    revision: number;
    replacement?: true;
    items: RecordChanges<AppItemRecord>;
    feeds: RecordChanges<AppFeedRecord>;
    accounts: RecordChanges<AppAccountRecord>;
    categories: RecordChanges<FeedCategory>;
}
