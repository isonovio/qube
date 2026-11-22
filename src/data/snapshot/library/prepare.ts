import { accountRecordSchema } from "#src/data/models/account.ts";
import { accountKey } from "#src/data/models/account.ts";
import { feedRecordSchema } from "#src/data/models/feed.ts";
import { feedKey } from "#src/data/models/feed.ts";
import { categorySchema } from "#src/data/models/feed-category.ts";
import { itemRecordSchema } from "#src/data/models/item.ts";
import { itemKey } from "#src/data/models/item.ts";
import { validateSnapshotFile } from "#src/data/snapshot/format/validation.ts";
import { snapshotVersion } from "#src/data/snapshot/models/file.ts";

import type { PreparedRestore, RestoreRecords, SnapshotValidator } from "./restore.ts";

export function prepareRestore(value: unknown, validators: readonly SnapshotValidator[]): PreparedRestore {
    const file = validateSnapshotFile(value);
    if (file.payload.kind !== "snapshot") throw new Error("Restore requires a complete snapshot. Replay increments first.");
    if (file.payload.version !== snapshotVersion) throw new Error("This snapshot record format is not supported for restore.");
    const records: RestoreRecords = { items: [], feeds: [], accounts: [], categories: [] };
    for (const record of file.payload.records) {
        let key: string;
        switch (record.collection) {
            case "itemRecords": {
                const parsed = itemRecordSchema.safeParse(record.value);
                if (!parsed.success) throw new Error(`Invalid item record: ${record.id}`);
                records.items.push(parsed.data);
                key = itemKey(parsed.data.identity);
                break;
            }
            case "feedRecords": {
                const parsed = feedRecordSchema.safeParse(record.value);
                if (!parsed.success) throw new Error(`Invalid feed record: ${record.id}`);
                records.feeds.push(parsed.data);
                key = feedKey(parsed.data.identity);
                break;
            }
            case "accountRecords": {
                const parsed = accountRecordSchema.safeParse(record.value);
                if (!parsed.success) throw new Error(`Invalid account record: ${record.id}`);
                records.accounts.push(parsed.data);
                key = accountKey(parsed.data.identity);
                break;
            }
            case "categories": {
                const parsed = categorySchema.safeParse(record.value);
                if (!parsed.success) throw new Error(`Invalid category record: ${record.id}`);
                records.categories.push(parsed.data);
                key = parsed.data.id;
                break;
            }
            default:
                throw new Error(`Unsupported snapshot collection: ${record.collection}`);
        }
        if (key !== record.id) throw new Error(`Snapshot record key does not match its identity: ${record.id}`);
    }
    const categories = new Set(records.categories.map((category) => category.id));
    for (const feed of records.feeds) {
        if (feed.status.priority !== null && (!Number.isInteger(feed.status.priority) || feed.status.priority < 1 || feed.status.priority > 7))
            throw new Error(`Invalid feed priority: ${feedKey(feed.identity)}`);
        if (feed.status.categoryId !== null && !categories.has(feed.status.categoryId)) throw new Error(`Missing feed category: ${feed.status.categoryId}`);
    }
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
    return {
        records: structuredClone(records),
        preview: {
            createdAt: file.payload.createdAt,
            items: records.items.length,
            feeds: records.feeds.length,
            accounts: records.accounts.length,
            categories: records.categories.length,
        },
    };
}
