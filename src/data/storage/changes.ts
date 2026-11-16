import { itemKey } from "../models/item.ts";
import { feedKey } from "../models/feed.ts";
import { accountKey, type AppAccountRecord } from "../models/account.ts";
import type { FeedCategory } from "../models/feed-category.ts";
import type { ItemRecord, FeedRecord, WriteAccess } from "./access.ts";

export interface RecordChanges<T> {
    upserts: T[];
    deleted: string[];
}
export interface CommittedUpdate {
    revision: number;
    items: RecordChanges<ItemRecord>;
    feeds: RecordChanges<FeedRecord>;
    accounts: RecordChanges<AppAccountRecord>;
    categories: RecordChanges<FeedCategory>;
}

function collection<T>(key: (record: T) => string) {
    const records = new Map<string, T>();
    const deleted = new Set<string>();
    return {
        save(record: T) {
            const id = key(record);
            records.set(id, record);
            deleted.delete(id);
        },
        remove(id: string) {
            records.delete(id);
            deleted.add(id);
        },
        changes(): RecordChanges<T> {
            return { upserts: [...records.values()], deleted: [...deleted] };
        },
    };
}

export function trackWrites(access: WriteAccess) {
    const items = collection<ItemRecord>((record) => itemKey(record.identity));
    const feeds = collection<FeedRecord>((record) => feedKey(record.identity));
    const accounts = collection<AppAccountRecord>((record) => accountKey(record.identity));
    const categories = collection<FeedCategory>((record) => record.id);
    const tracked: WriteAccess = {
        ...access,
        async saveItemRecord(record) {
            const saved = structuredClone(record);
            await access.saveItemRecord(saved);
            items.save(saved);
        },
        async saveFeed(record) {
            const saved = structuredClone(record);
            await access.saveFeed(saved);
            feeds.save(saved);
        },
        async saveAccountRecord(record) {
            const saved = structuredClone(record);
            await access.saveAccountRecord(saved);
            accounts.save(saved);
        },
        async saveCategory(record) {
            const saved = structuredClone(record);
            await access.saveCategory(saved);
            categories.save(saved);
        },
        async removeCategory(id) {
            await access.removeCategory(id);
            categories.remove(id);
        },
    };
    return {
        access: tracked,
        committed(revision: number): CommittedUpdate {
            return { revision, items: items.changes(), feeds: feeds.changes(), accounts: accounts.changes(), categories: categories.changes() };
        },
    };
}
