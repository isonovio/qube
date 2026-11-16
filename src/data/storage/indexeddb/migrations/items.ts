import type { IDBPDatabase, IDBPTransaction } from "idb";
import { itemKey } from "../../../models/item.ts";

// Version 6 stored Bilibili traits and user state in separate stores.
export async function migrateItems(database: IDBPDatabase, transaction: IDBPTransaction<unknown, string[], "versionchange">): Promise<void> {
    const [items, statuses, links] = await Promise.all([
        transaction.objectStore("items").getAll(),
        transaction.objectStore("itemStatuses").getAll(),
        transaction.objectStore("itemFeeds").getAll(),
    ]);
    const byId = new Map(statuses.map((status) => [status.itemId, status]));
    const keys = new Map<string, string>();
    const records = transaction.objectStore("itemRecords");
    if (byId.size !== items.length) throw new Error("Cannot migrate inconsistent item/status records.");
    for (const item of items) {
        const status = byId.get(item.id);
        if (item.type !== "bilibili_video" || !item.bvid || item.id !== `bilibili:video:${encodeURIComponent(item.bvid)}` || !status || status.type !== item.type) {
            throw new Error("Cannot migrate unsupported or inconsistent item data.");
        }
        const { id, type, bvid, metadata, ...traits } = item;
        const { itemId, type: statusType, ...userState } = status;
        const identity = { integration: "bilibili", id: bvid };
        const key = itemKey(identity);
        keys.set(id, key);
        await records.put({ identity, metadata: { ...traits, ...metadata }, status: userState }, key);
    }
    const relationships = transaction.objectStore("itemFeeds");
    await relationships.clear();
    for (const link of links) {
        const itemId = keys.get(link.itemId);
        if (!itemId) throw new Error("Cannot migrate an item relationship without its record.");
        await relationships.put({ ...link, itemId });
    }
    const feedStates = transaction.objectStore("feedUserStates");
    function migrateKey(key: string): string {
        const prefix = "bilibili:video:";
        return key.startsWith(prefix) ? itemKey({ integration: "bilibili", id: decodeURIComponent(key.slice(prefix.length)) }) : key;
    }
    for (const state of await feedStates.getAll()) {
        if (!state.feedId.startsWith("bilibili:up:")) continue;
        await feedStates.put({
            ...state,
            ...(state.videoHeadIds ? { videoHeadIds: state.videoHeadIds.map(migrateKey) } : {}),
            ...(state.videoCursor ? { videoCursor: { ...state.videoCursor, seenIds: state.videoCursor.seenIds.map(migrateKey) } } : {}),
        });
    }
    database.deleteObjectStore("items");
    database.deleteObjectStore("itemStatuses");
}
