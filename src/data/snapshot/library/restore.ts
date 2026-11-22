import type { LibraryCollections } from "../../library/collections.ts";

export type RestoreRecords = Omit<LibraryCollections, "revision">;

export interface SnapshotValidator {
    integration: string;
    validate(records: RestoreRecords): void;
}

export interface PreparedRestore {
    records: RestoreRecords;
    preview: { createdAt: number; items: number; feeds: number; accounts: number; categories: number };
}
