import type { IDBPTransaction } from "idb";

export async function migrateFeedStatus(transaction: IDBPTransaction<unknown, string[], "versionchange">): Promise<void> {
    const store = transaction.objectStore("feedRecords");
    for (const key of await store.getAllKeys()) {
        const record = await store.get(key);
        const { fetchedAt, ...metadata } = record.metadata;
        if (!Number.isSafeInteger(fetchedAt) || fetchedAt < 0) throw new Error("Cannot migrate invalid feed metadata timestamp.");
        await store.put({ ...record, metadata, status: { ...record.status, metadataFetchedAt: fetchedAt } }, key);
    }
}
