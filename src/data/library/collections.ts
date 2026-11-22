import type { AppAccountRecord } from "#src/data/models/account.ts";
import { accountKey } from "#src/data/models/account.ts";
import type { AppFeedRecord } from "#src/data/models/feed.ts";
import { feedKey } from "#src/data/models/feed.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";
import type { AppItemRecord } from "#src/data/models/item.ts";
import { itemKey } from "#src/data/models/item.ts";

import type { CommittedUpdate, RecordChanges } from "./changes.ts";

export interface LibraryCollections {
    revision: number;
    items: AppItemRecord[];
    feeds: AppFeedRecord[];
    accounts: AppAccountRecord[];
    categories: FeedCategory[];
}

export function emptyLibrary(): LibraryCollections {
    return { revision: 0, items: [], feeds: [], accounts: [], categories: [] };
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

export function applyCommittedUpdate(library: LibraryCollections, update: CommittedUpdate): LibraryCollections {
    if (update.revision <= library.revision) return library;
    if (update.revision !== library.revision + 1) throw new Error("Library changes have a gap. Reload a snapshot.");
    return {
        revision: update.revision,
        items: applyRecords(library.items, update.items, (record) => itemKey(record.identity)),
        feeds: applyRecords(library.feeds, update.feeds, (record) => feedKey(record.identity)),
        accounts: applyRecords(library.accounts, update.accounts, (record) => accountKey(record.identity)),
        categories: applyRecords(library.categories, update.categories, (record) => record.id),
    };
}
