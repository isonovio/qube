import type { CommittedUpdate } from "../../../data/library/changes.ts";
import { deltaRecords } from "../../../data/snapshot/library/capture.ts";
import { recordKey, type SnapshotRecord } from "../../../data/snapshot/models/record.ts";

export interface BackupQueue {
    readonly revision: number | null;
    readonly generation: number;
    invalidate(): void;
    push(update: CommittedUpdate | null): void;
    batch(target: number, previousChecksum: string | null): { records: SnapshotRecord[]; deleted: string[] } | null;
    acknowledge(savedRevision: number, savedChecksum: string | null, expectedGeneration: number): void;
}

export function createBackupQueue(): BackupQueue {
    let revision: number | null = null;
    let checksum: string | null = null;
    let generation = 0;
    const pending = new Map<number, CommittedUpdate>();
    function invalidate(): void {
        revision = null;
        generation++;
        pending.clear();
    }
    return {
        invalidate,
        push(update: CommittedUpdate | null): void {
            if (!update || update.replacement) {
                invalidate();
                return;
            }
            if (revision !== null && update.revision <= revision) return;
            pending.set(update.revision, update);
            if (pending.size > 1000) invalidate();
        },
        get revision() {
            return revision;
        },
        get generation() {
            return generation;
        },
        batch(target: number, previousChecksum: string | null): { records: SnapshotRecord[]; deleted: string[] } | null {
            if (revision === null || checksum !== previousChecksum || target < revision) return null;
            const records = new Map<string, SnapshotRecord>();
            const deleted = new Set<string>();
            for (let next = revision + 1; next <= target; next++) {
                const update = pending.get(next);
                if (!update) return null;
                const delta = deltaRecords(update);
                for (const record of delta.records) {
                    const key = recordKey(record);
                    records.set(key, record);
                    deleted.delete(key);
                }
                for (const key of delta.deleted) {
                    records.delete(key);
                    deleted.add(key);
                }
            }
            return { records: [...records.values()], deleted: [...deleted] };
        },
        acknowledge(savedRevision: number, savedChecksum: string | null, expectedGeneration: number): void {
            if (generation !== expectedGeneration) return;
            revision = savedRevision;
            checksum = savedChecksum;
            for (const key of pending.keys()) if (key <= revision) pending.delete(key);
        },
    };
}
