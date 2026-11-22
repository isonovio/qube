import type { SnapshotFile } from "../models/file.ts";
import { recordKey } from "../models/record.ts";
import { checksum } from "./checksum.ts";
import { snapshotFileSchema } from "./schema.ts";

export function validateSnapshotFile(value: unknown): SnapshotFile {
    const parsed = snapshotFileSchema.safeParse(value);
    if (!parsed.success) throw new Error("Backup is invalid or its checksum does not match.");
    // Validate structure without replacing the original, checksummed payload or its extensions.
    const file = value as SnapshotFile;
    const payload = file.payload;
    if (
        (payload.kind === "snapshot" ? payload.previousChecksum !== null || payload.deleted.length > 0 : typeof payload.previousChecksum !== "string") ||
        file.checksum !== checksum(payload)
    )
        throw new Error("Backup is invalid or its checksum does not match.");
    const keys = payload.records.map(recordKey);
    if (new Set(keys).size !== keys.length) throw new Error("Backup contains duplicate records.");
    return file;
}
