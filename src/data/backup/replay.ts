import type { RecordMigration } from "../library/record-migration.ts";
import type { BackupFile } from "./models/file.ts";
import { recordKey, type BackupRecord } from "./models/record.ts";
import { checksum } from "./format/checksum.ts";

export function replayBackups(files: BackupFile[], migrations: readonly RecordMigration[] = []): BackupRecord[] {
    const records = new Map<string, BackupRecord>();
    let previous: BackupFile | undefined;
    for (const file of files) {
        const payload = file.payload;
        if (file.checksum !== checksum(payload)) throw new Error("Backup checksum does not match.");
        if (!previous) {
            if (payload.kind !== "snapshot" || payload.previousChecksum !== null) throw new Error("Restoration must start with a snapshot.");
        } else if (
            payload.chainId !== previous.payload.chainId ||
            payload.sequence !== previous.payload.sequence + 1 ||
            payload.kind !== "increment" ||
            payload.previousChecksum !== previous.checksum
        ) {
            throw new Error("Backup chain has a missing or unrelated file.");
        }
        for (const key of payload.deleted) records.delete(key);
        for (const record of payload.records) records.set(recordKey(record), record);
        previous = file;
    }
    if (!previous) throw new Error("No backup snapshot found.");
    // Verify and replay original bytes before changing record shapes; old checksums remain valid.
    return [...records.values()].map((record) => {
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
