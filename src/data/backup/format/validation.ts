import type { BackupFile } from "../models/file.ts";
import { collections, recordKey } from "../models/record.ts";
import { checksum } from "./checksum.ts";

export function validateBackup(value: unknown): BackupFile {
    const file = value as BackupFile;
    const payload = file?.payload;
    if (
        !payload ||
        payload.format !== "qube-backup" ||
        (payload.version !== 1 && payload.version !== 2 && payload.version !== 3 && payload.version !== 4 && payload.version !== 5 && payload.version !== 6) ||
        !/^[a-f0-9-]{36}$/.test(payload.chainId) ||
        !Number.isSafeInteger(payload.sequence) ||
        payload.sequence < 1 ||
        !Number.isSafeInteger(payload.createdAt) ||
        payload.createdAt < 0 ||
        !["snapshot", "increment"].includes(payload.kind) ||
        !Array.isArray(payload.records) ||
        !Array.isArray(payload.deleted) ||
        payload.records.some((record) => !record || !collections.includes(record.collection) || typeof record.id !== "string" || !record.id || record.value === undefined) ||
        payload.deleted.some((key) => typeof key !== "string") ||
        (payload.kind === "snapshot" ? payload.previousChecksum !== null || payload.deleted.length > 0 : typeof payload.previousChecksum !== "string") ||
        file.checksum !== checksum(payload)
    )
        throw new Error("Backup is invalid or its checksum does not match.");
    const keys = payload.records.map(recordKey);
    if (new Set(keys).size !== keys.length) throw new Error("Backup contains duplicate records.");
    return file;
}
