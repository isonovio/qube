import type { Storage } from "#src/data/library/access.ts";
import type { ChangesByCollection } from "#src/data/library/changes.ts";
import { eachCollection, type RecordsByCollection, recordsByCollection } from "#src/data/library/collection-kinds.ts";
import { recordKey, type SnapshotRecord } from "#src/data/snapshot/models/record.ts";

export function snapshotRecords(library: RecordsByCollection): SnapshotRecord[] {
    return eachCollection((name, kind) => library[name].map((value) => ({ collection: kind.store, id: kind.key(value), value }))).flat();
}

export function deltaRecords(update: ChangesByCollection): { records: SnapshotRecord[]; deleted: string[] } {
    return {
        records: snapshotRecords(recordsByCollection((name) => update[name].upserts)),
        deleted: eachCollection((name, kind) => update[name].deleted.map((id) => recordKey({ collection: kind.store, id }))).flat(),
    };
}

export async function captureSnapshot(storage: Pick<Storage, "snapshot">): Promise<{ revision: number; records: SnapshotRecord[] }> {
    const library = await storage.snapshot();
    return { revision: library.revision, records: snapshotRecords(library) };
}
