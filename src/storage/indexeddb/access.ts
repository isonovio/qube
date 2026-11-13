import type { IDBPTransaction } from "idb";
import type { ReadAccess, WriteAccess } from "../access.ts";
import type { LibrarySchema, storeNames } from "./schema.ts";

export function createReadAccess(tx: IDBPTransaction<LibrarySchema, typeof storeNames, "readonly" | "readwrite">): ReadAccess {
    return {
        async loadKnownAccount(identity) {
            return await tx.objectStore("knownAccounts").get([identity.integration, identity.accountId]) ?? null;
        },
        async loadItemRecord(itemId) {
            const [item, status] = await Promise.all([
                tx.objectStore("items").get(itemId), tx.objectStore("itemStatuses").get(itemId),
            ]);
            if (!item && !status) return null;
            if (!item || !status) throw new Error("Saved item and status are inconsistent.");
            return { item, status };
        },
        async loadItemRecords() {
            const [items, statuses] = await Promise.all([
                tx.objectStore("items").getAll(), tx.objectStore("itemStatuses").getAll(),
            ]);
            const byId = new Map(statuses.map((status) => [status.itemId, status]));
            return items.map((item) => {
                const status = byId.get(item.id);
                if (!status) throw new Error("A saved item is missing its status.");
                return { item, status };
            });
        },
        async loadFeed(feedId) { return await tx.objectStore("feeds").get(feedId) ?? null; },
        async loadFeedPreferences(feedId) { return await tx.objectStore("feedUserStates").get(feedId) ?? null; },
    };
}

export function createWriteAccess(tx: IDBPTransaction<LibrarySchema, typeof storeNames, "readwrite">): WriteAccess {
    return {
        ...createReadAccess(tx),
        async saveKnownAccount(account) { await tx.objectStore("knownAccounts").put(account); },
        async saveItemRecord({ item, status }) {
            if (item.id !== status.itemId) throw new Error("Item and status identities must match.");
            await tx.objectStore("items").put(item);
            await tx.objectStore("itemStatuses").put(status);
        },
        async saveFeed(record) { await tx.objectStore("feeds").put(record); },
        async saveFeedPreferences(state) { await tx.objectStore("feedUserStates").put(state); },
        async replaceItemFeeds(itemId, feedIds) {
            const links = tx.objectStore("itemFeeds");
            for (const key of await links.index("itemId").getAllKeys(itemId)) await links.delete(key);
            for (const feedId of new Set(feedIds)) await links.put({ itemId, feedId });
        },
    };
}
