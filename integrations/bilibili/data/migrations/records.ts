import type { RecordMigration } from "../../../../src/data/library/record-migration.ts";
import { migrateAccountStatus } from "./account.ts";
import { migrateFeedStatus } from "./feed.ts";
import { migrateVideoMetadata, migrateVideoStatus } from "./video.ts";

export const bilibiliRecordMigration: RecordMigration = {
    integration: "bilibili",
    version: 1,
    item: (record) => ({ ...record, metadata: migrateVideoMetadata(record.metadata), status: migrateVideoStatus(record.status) }),
    feed: (record) => ({ ...record, status: migrateFeedStatus(record.status) }),
    account: (record) => ({ ...record, status: migrateAccountStatus(record.status) }),
};
