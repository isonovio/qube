import type { AppItemRecord } from "../models/item.ts";
import type { AppFeedRecord } from "../models/feed.ts";
import type { AppAccountRecord } from "../models/account.ts";

export interface RecordMigration {
    integration: string;
    version: number;
    item(record: AppItemRecord): AppItemRecord;
    feed(record: AppFeedRecord): AppFeedRecord;
    account(record: AppAccountRecord): AppAccountRecord;
}
