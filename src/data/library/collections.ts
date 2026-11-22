import type { ChangesByCollection, CommittedUpdate, RecordChanges } from "./changes.ts";
import { type RecordsByCollection, recordsByCollection } from "./collection-kinds.ts";

export interface LibraryCollections extends RecordsByCollection {
    revision: number;
}

export function emptyLibrary(): LibraryCollections {
    return { revision: 0, ...recordsByCollection(() => []) };
}

function applyRecords<T>(previous: T[], changes: RecordChanges<T>, key: (record: T) => string): T[] {
    if (!changes.upserts.length && !changes.deleted.length) return previous;
    const replacements = new Map(changes.upserts.map((record) => [key(record), record]));
    const deleted = new Set(changes.deleted);
    const result: T[] = [];
    for (const record of previous) {
        const id = key(record);
        if (!deleted.has(id)) result.push(replacements.get(id) ?? record);
        replacements.delete(id);
    }
    return result.concat([...replacements.values()]);
}

function applyChanges(records: RecordsByCollection, changes: ChangesByCollection): RecordsByCollection {
    return recordsByCollection((name, kind) => applyRecords(records[name], changes[name], kind.key));
}

export function applyCommittedUpdate(library: LibraryCollections, update: CommittedUpdate): LibraryCollections {
    if (update.revision <= library.revision) return library;
    if (update.revision !== library.revision + 1) throw new Error("Library changes have a gap. Reload a snapshot.");
    return { revision: update.revision, ...applyChanges(library, update) };
}
