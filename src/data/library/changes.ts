import { type CollectionKind, type CollectionName, type CollectionRecords, eachCollection } from "./collection-kinds.ts";

export interface RecordChanges<T> {
    upserts: T[];
    deleted: string[];
}

export type ChangesByCollection = { [N in CollectionName]: RecordChanges<CollectionRecords[N]> };

export interface CommittedUpdate extends ChangesByCollection {
    revision: number;
    replacement?: true;
}

export function changesByCollection(
    build: <N extends CollectionName>(name: N, kind: CollectionKind<CollectionRecords[N]>) => RecordChanges<CollectionRecords[N]>,
): ChangesByCollection {
    return Object.fromEntries(eachCollection((name, kind) => [name, build(name, kind)])) as ChangesByCollection;
}
