import { accountKey } from "../models/account.ts";
import { feedKey } from "../models/feed.ts";
import { itemKey } from "../models/item.ts";
import type { LibraryCollections } from "../library/collections.ts";
import type { CommittedUpdate } from "../library/changes.ts";
import { recordKey, type BackupRecord } from "./models/record.ts";

export function snapshotRecords(library: LibraryCollections): BackupRecord[] {
    return [
        ...library.items.map((value) => ({ collection: "itemRecords" as const, id: itemKey(value.identity), value })),
        ...library.feeds.map((value) => ({ collection: "feedRecords" as const, id: feedKey(value.identity), value })),
        ...library.accounts.map((value) => ({ collection: "accountRecords" as const, id: accountKey(value.identity), value })),
        ...library.categories.map((value) => ({ collection: "categories" as const, id: value.id, value })),
    ];
}

export function deltaRecords(update: CommittedUpdate): { records: BackupRecord[]; deleted: string[] } {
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
