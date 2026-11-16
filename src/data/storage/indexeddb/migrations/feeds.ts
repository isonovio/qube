import type { IDBPDatabase, IDBPTransaction } from "idb";
import { feedKey } from "../../../models/feed.ts";

function migrateKey(key: string): string {
    const prefix = "bilibili:up:";
    if (!key.startsWith(prefix)) throw new Error("Cannot migrate unsupported feed identity.");
    return feedKey({ integration: "bilibili", id: decodeURIComponent(key.slice(prefix.length)) });
}

export async function migrateFeeds(database: IDBPDatabase, transaction: IDBPTransaction<unknown, string[], "versionchange">): Promise<void> {
    const feeds = await transaction.objectStore("feeds").getAll();
    const statuses = await transaction.objectStore("feedUserStates").getAll();
    const byId = new Map(statuses.map((status) => [status.feedId, status]));
    if (byId.size !== feeds.length) throw new Error("Cannot migrate inconsistent feed/status records.");
    for (const record of feeds) {
        const feed = record.data;
        const previous = byId.get(record.id);
        if (!previous || feed.type !== "bilibili_up" || !feed.mid || feed.id !== record.id || record.id !== `bilibili:up:${encodeURIComponent(feed.mid)}`) {
            throw new Error("Cannot migrate unsupported or inconsistent feed data.");
        }
        const { feedId, ...status } = previous;
        const identity = { integration: "bilibili", id: feed.mid };
        await transaction.objectStore("feedRecords").put({ identity, metadata: { ...feed.metadata, fetchedAt: record.fetchedAt }, status }, feedKey(identity));
    }
    const links = transaction.objectStore("itemFeeds");
    const relationships = await links.getAll();
    await links.clear();
    for (const link of relationships) {
        if (!byId.has(link.feedId)) throw new Error("Cannot migrate a feed relationship without its record.");
        await links.put({ ...link, feedId: migrateKey(link.feedId) });
    }
    const items = transaction.objectStore("itemRecords");
    for (const key of await items.getAllKeys()) {
        const record = await items.get(key);
        if (record.identity.integration !== "bilibili") continue;
        record.metadata.creators = record.metadata.creators.map((creator: { id: string }) => ({ ...creator, id: migrateKey(creator.id) }));
        await items.put(record, key);
    }
    const accounts = transaction.objectStore("accountStatuses");
    for (const status of await accounts.getAll()) {
        if (status.integration !== "bilibili" || !status.followedFeedIds) continue;
        await accounts.put({ ...status, followedFeedIds: status.followedFeedIds.map(migrateKey) });
    }
    database.deleteObjectStore("feeds");
    database.deleteObjectStore("feedUserStates");
}
