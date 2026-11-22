import type { AppItemRecord } from "../models/item.ts";
import type { AppFeedRecord } from "../models/feed.ts";
import type { AppAccountRecord } from "../models/account.ts";
import type { FeedCategory } from "../models/feed-category.ts";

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
