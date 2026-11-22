import { type CollectionKind, eachCollection, type RecordsByCollection, recordsByCollection } from "#src/data/library/collection-kinds.ts";
import { feedKey, isFeedPriority } from "#src/data/models/feed.ts";
import { validateSnapshotFile } from "#src/data/snapshot/format/validation.ts";
import { snapshotVersion } from "#src/data/snapshot/models/file.ts";
import type { SnapshotRecord } from "#src/data/snapshot/models/record.ts";

import type { PreparedRestore, SnapshotValidator } from "./restore.ts";

// A record's value must fit its collection's schema and be filed under the key its own identity produces.
function parse<T>(kind: CollectionKind<T>, record: SnapshotRecord): T {
    const parsed = kind.schema.safeParse(record.value);
    if (!parsed.success) throw new Error(`Invalid ${kind.label} record: ${record.id}`);
    if (kind.key(parsed.data) !== record.id) throw new Error(`Snapshot record key does not match its identity: ${record.id}`);
    return parsed.data;
}

function parseRecords(source: readonly SnapshotRecord[]): RecordsByCollection {
    const stores: string[] = eachCollection((_name, kind) => kind.store);
    const unsupported = source.find((record) => !stores.includes(record.collection));
    if (unsupported) throw new Error(`Unsupported snapshot collection: ${unsupported.collection}`);
    return recordsByCollection((_name, kind) => source.filter((record) => record.collection === kind.store).map((record) => parse(kind, record)));
}

function checkFeedPreferences(records: RecordsByCollection): void {
    const categories = new Set(records.categories.map((category) => category.id));
    for (const feed of records.feeds) {
        const { priority, categoryId } = feed.status;
        if (priority !== null && !isFeedPriority(priority)) throw new Error(`Invalid feed priority: ${feedKey(feed.identity)}`);
        if (categoryId !== null && !categories.has(categoryId)) throw new Error(`Missing feed category: ${categoryId}`);
    }
}

// Each integration validates its own records; categories are shared by all of them.
function checkIntegrationRecords(records: RecordsByCollection, validators: readonly SnapshotValidator[]): void {
    const integrations = new Set([...records.items, ...records.feeds, ...records.accounts].map((record) => record.identity.integration));
    for (const integration of integrations) {
        const validator = validators.find((candidate) => candidate.integration === integration);
        if (!validator) throw new Error(`Unsupported snapshot integration: ${integration}`);
        validator.validate({
            items: records.items.filter((record) => record.identity.integration === integration),
            feeds: records.feeds.filter((record) => record.identity.integration === integration),
            accounts: records.accounts.filter((record) => record.identity.integration === integration),
            categories: records.categories,
        });
    }
}

export function prepareRestore(value: unknown, validators: readonly SnapshotValidator[]): PreparedRestore {
    const file = validateSnapshotFile(value);
    if (file.payload.kind !== "snapshot") throw new Error("Restore requires a complete snapshot. Replay increments first.");
    if (file.payload.version !== snapshotVersion) throw new Error("This snapshot record format is not supported for restore.");
    const records = parseRecords(file.payload.records);
    checkFeedPreferences(records);
    checkIntegrationRecords(records, validators);
    const { items, feeds, accounts, categories } = records;
    return {
        records: structuredClone(records),
        preview: { createdAt: file.payload.createdAt, items: items.length, feeds: feeds.length, accounts: accounts.length, categories: categories.length },
    };
}
