import type { AppAccountRecord } from "#src/data/models/account.ts";
import type { AppFeedRecord } from "#src/data/models/feed.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";

export interface RecordMigration {
    integration: string;
    version: number;
    item(record: AppItemRecord): AppItemRecord;
    feed(record: AppFeedRecord): AppFeedRecord;
    account(record: AppAccountRecord): AppAccountRecord;
}
