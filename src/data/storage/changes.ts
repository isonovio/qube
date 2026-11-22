import type { WriteAccess } from "#src/data/library/access.ts";
import type { CommittedUpdate, RecordChanges } from "#src/data/library/changes.ts";
import { collectionKinds } from "#src/data/library/collection-kinds.ts";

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
    const items = collection(collectionKinds.items.key);
    const feeds = collection(collectionKinds.feeds.key);
    const accounts = collection(collectionKinds.accounts.key);
    const categories = collection(collectionKinds.categories.key);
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
