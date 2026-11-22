import { accountKey, accountRecordSchema, type AppAccountRecord } from "#src/data/models/account.ts";
import { type AppFeedRecord, feedKey, feedRecordSchema } from "#src/data/models/feed.ts";
import { categorySchema, type FeedCategory } from "#src/data/models/feed-category.ts";
import { type AppItemRecord, itemKey, itemRecordSchema } from "#src/data/models/item.ts";

export interface CollectionRecords {
    items: AppItemRecord;
    feeds: AppFeedRecord;
    accounts: AppAccountRecord;
    categories: FeedCategory;
}

export type CollectionName = keyof CollectionRecords;

export interface CollectionKind<T> {
    readonly store: "itemRecords" | "feedRecords" | "accountRecords" | "categories";
    readonly label: string;
    readonly schema: { safeParse(value: unknown): { success: true; data: T } | { success: false } };
    key(record: T): string;
}

export const collectionKinds: { readonly [N in CollectionName]: CollectionKind<CollectionRecords[N]> } = {
    items: { store: "itemRecords", label: "item", schema: itemRecordSchema, key: (record) => itemKey(record.identity) },
    feeds: { store: "feedRecords", label: "feed", schema: feedRecordSchema, key: (record) => feedKey(record.identity) },
    accounts: { store: "accountRecords", label: "account", schema: accountRecordSchema, key: (record) => accountKey(record.identity) },
    categories: { store: "categories", label: "category", schema: categorySchema, key: (category) => category.id },
};

export const collectionNames = Object.keys(collectionKinds) as CollectionName[];

export type RecordsByCollection = { [N in CollectionName]: CollectionRecords[N][] };

// The cast: TypeScript cannot relate the kind looked up by a name to that name.
export function eachCollection<R>(visit: <N extends CollectionName>(name: N, kind: CollectionKind<CollectionRecords[N]>) => R): R[] {
    return collectionNames.map((name) => visit(name, collectionKinds[name] as never));
}

export function recordsByCollection(build: <N extends CollectionName>(name: N, kind: CollectionKind<CollectionRecords[N]>) => CollectionRecords[N][]): RecordsByCollection {
    return Object.fromEntries(eachCollection((name, kind) => [name, build(name, kind)])) as RecordsByCollection;
}
