import type * as z from "zod/mini";

import { accountKey, accountRecordSchema } from "#src/data/models/account.ts";
import { feedKey, feedRecordSchema } from "#src/data/models/feed.ts";
import { categorySchema } from "#src/data/models/feed-category.ts";
import { itemKey, itemRecordSchema } from "#src/data/models/item.ts";
import { validateSnapshotFile } from "#src/data/snapshot/format/validation.ts";
import { snapshotVersion } from "#src/data/snapshot/models/file.ts";
import type { SnapshotRecord } from "#src/data/snapshot/models/record.ts";

import type { PreparedRestore, RestoreRecords, SnapshotValidator } from "./restore.ts";

// A record's value must fit its collection's schema and be filed under the key its own identity produces.
function parse<S extends z.ZodMiniType>(schema: S, record: SnapshotRecord, kind: string, key: (value: z.infer<S>) => string): z.infer<S> {
    const parsed = schema.safeParse(record.value);
    if (!parsed.success) throw new Error(`Invalid ${kind} record: ${record.id}`);
    if (key(parsed.data) !== record.id) throw new Error(`Snapshot record key does not match its identity: ${record.id}`);
    return parsed.data;
}

function parseRecords(source: readonly SnapshotRecord[]): RestoreRecords {
    const records: RestoreRecords = { items: [], feeds: [], accounts: [], categories: [] };
    for (const record of source) {
        if (record.collection === "itemRecords") records.items.push(parse(itemRecordSchema, record, "item", (value) => itemKey(value.identity)));
        else if (record.collection === "feedRecords") records.feeds.push(parse(feedRecordSchema, record, "feed", (value) => feedKey(value.identity)));
        else if (record.collection === "accountRecords") records.accounts.push(parse(accountRecordSchema, record, "account", (value) => accountKey(value.identity)));
        else if (record.collection === "categories") records.categories.push(parse(categorySchema, record, "category", (value) => value.id));
        else throw new Error(`Unsupported snapshot collection: ${record.collection}`);
    }
    return records;
}

function checkFeedPreferences(records: RestoreRecords): void {
    const categories = new Set(records.categories.map((category) => category.id));
    for (const feed of records.feeds) {
        const { priority, categoryId } = feed.status;
        if (priority !== null && (!Number.isInteger(priority) || priority < 1 || priority > 7)) throw new Error(`Invalid feed priority: ${feedKey(feed.identity)}`);
        if (categoryId !== null && !categories.has(categoryId)) throw new Error(`Missing feed category: ${categoryId}`);
    }
}

// Each integration validates its own records; categories are shared by all of them.
function checkIntegrationRecords(records: RestoreRecords, validators: readonly SnapshotValidator[]): void {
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
