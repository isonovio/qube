import type { RecordMigration } from "../../library/record-migration.ts";
import type { SnapshotRecord } from "../models/record.ts";

export function migrateSnapshot(records: SnapshotRecord[], migrations: readonly RecordMigration[]): SnapshotRecord[] {
    return records.map((record) => {
        const value = record.value as { identity?: { integration: string } };
        const migration = migrations.find((candidate) => candidate.integration === value?.identity?.integration);
        if (!migration) return record;
        const convert =
            record.collection === "itemRecords"
                ? migration.item
                : record.collection === "feedRecords"
                  ? migration.feed
                  : record.collection === "accountRecords"
                    ? migration.account
                    : null;
        return convert ? { ...record, value: convert(record.value as never) } : record;
    });
}
