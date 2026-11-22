import type { Storage } from "#src/data/library/access.ts";
import type { CommittedUpdate } from "#src/data/library/changes.ts";
import type { LibraryCollections } from "#src/data/library/collections.ts";
import { accountKey } from "#src/data/models/account.ts";
import { feedKey } from "#src/data/models/feed.ts";
import { itemKey } from "#src/data/models/item.ts";
import { recordKey, type SnapshotRecord } from "#src/data/snapshot/models/record.ts";

export function snapshotRecords(library: LibraryCollections): SnapshotRecord[] {
    return [
        ...library.items.map((value) => ({ collection: "itemRecords" as const, id: itemKey(value.identity), value })),
        ...library.feeds.map((value) => ({ collection: "feedRecords" as const, id: feedKey(value.identity), value })),
        ...library.accounts.map((value) => ({ collection: "accountRecords" as const, id: accountKey(value.identity), value })),
        ...library.categories.map((value) => ({ collection: "categories" as const, id: value.id, value })),
    ];
}

export function deltaRecords(update: CommittedUpdate): { records: SnapshotRecord[]; deleted: string[] } {
    return {
        records: snapshotRecords({
            revision: update.revision,
            items: update.items.upserts,
            feeds: update.feeds.upserts,
            accounts: update.accounts.upserts,
            categories: update.categories.upserts,
        }),
        deleted: (
            [
                ["itemRecords", update.items.deleted],
                ["feedRecords", update.feeds.deleted],
                ["accountRecords", update.accounts.deleted],
                ["categories", update.categories.deleted],
            ] as const
        ).flatMap(([collection, ids]) => ids.map((id) => recordKey({ collection, id }))),
    };
}

export async function captureSnapshot(storage: Pick<Storage, "snapshot">): Promise<{ revision: number; records: SnapshotRecord[] }> {
    const library = await storage.snapshot();
    return { revision: library.revision, records: snapshotRecords(library) };
}
