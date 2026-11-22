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
    // The name the collection is stored under, both in IndexedDB and in snapshot files.
    readonly store: "itemRecords" | "feedRecords" | "accountRecords" | "categories";
    // What one of its records is called in messages.
    readonly label: string;
    readonly schema: { safeParse(value: unknown): { success: true; data: T } | { success: false } };
    key(record: T): string;
}

// The one place that lists the library's collections.
export const collectionKinds: { readonly [N in CollectionName]: CollectionKind<CollectionRecords[N]> } = {
    items: { store: "itemRecords", label: "item", schema: itemRecordSchema, key: (record) => itemKey(record.identity) },
    feeds: { store: "feedRecords", label: "feed", schema: feedRecordSchema, key: (record) => feedKey(record.identity) },
    accounts: { store: "accountRecords", label: "account", schema: accountRecordSchema, key: (record) => accountKey(record.identity) },
    categories: { store: "categories", label: "category", schema: categorySchema, key: (category) => category.id },
};

export const collectionNames = Object.keys(collectionKinds) as CollectionName[];

export type RecordsByCollection = { [N in CollectionName]: CollectionRecords[N][] };

// Calls visit once per collection. Its type parameter ties the name to that collection's record type,
// so inside visit `records[name]` and `kind.key` agree without casts. The cast below is the only one:
// TypeScript cannot see that the kind looked up by a name is the kind for that name.
export function eachCollection<R>(visit: <N extends CollectionName>(name: N, kind: CollectionKind<CollectionRecords[N]>) => R): R[] {
    return collectionNames.map((name) => visit(name, collectionKinds[name] as never));
}

export function recordsByCollection(build: <N extends CollectionName>(name: N, kind: CollectionKind<CollectionRecords[N]>) => CollectionRecords[N][]): RecordsByCollection {
    return Object.fromEntries(eachCollection((name, kind) => [name, build(name, kind)])) as RecordsByCollection;
}
