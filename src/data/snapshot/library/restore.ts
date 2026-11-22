import type { RecordsByCollection } from "#src/data/library/collection-kinds.ts";

export interface SnapshotValidator {
    integration: string;
    validate(records: RecordsByCollection): void;
}

export interface PreparedRestore {
    records: RecordsByCollection;
    preview: { createdAt: number; items: number; feeds: number; accounts: number; categories: number };
}
