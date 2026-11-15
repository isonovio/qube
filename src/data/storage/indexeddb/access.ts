import type { IDBPTransaction } from "idb";
import type { ReadAccess, WriteAccess } from "../access.ts";
import type { LibrarySchema, storeNames } from "./schema.ts";

export function createReadAccess(
    tx: IDBPTransaction<
        LibrarySchema,
        typeof storeNames,
        "readonly" | "readwrite"
    >,
): ReadAccess {
    return {
        async loadCategories() {
            return tx.objectStore("categories").getAll();
        },
        async loadCategory(id) {
            return (await tx.objectStore("categories").get(id)) ?? null;
        },
        async loadAccountRecords() {
            const accounts = await tx.objectStore("accounts").getAll();
            return Promise.all(
                accounts.map(async (account) => {
                    const status = await tx
                        .objectStore("accountStatuses")
                        .get([account.integration, account.accountId]);
                    if (!status)
                        throw new Error(
                            "A saved account is missing its status.",
                        );
                    return { account, status };
                }),
            );
        },
        async loadAccountRecord(identity) {
            const key: [string, string] = [
                identity.integration,
                identity.accountId,
            ];
            const [account, status] = await Promise.all([
                tx.objectStore("accounts").get(key),
                tx.objectStore("accountStatuses").get(key),
            ]);
            if (!account && !status) return null;
            if (!account || !status)
                throw new Error("Saved account and status are inconsistent.");
            return { account, status };
        },
        async loadItemRecord(itemId) {
            const [item, status] = await Promise.all([
                tx.objectStore("items").get(itemId),
                tx.objectStore("itemStatuses").get(itemId),
            ]);
            if (!item && !status) return null;
            if (!item || !status)
                throw new Error("Saved item and status are inconsistent.");
            return { item, status };
        },
        async loadItemRecords() {
            const [items, statuses] = await Promise.all([
                tx.objectStore("items").getAll(),
                tx.objectStore("itemStatuses").getAll(),
            ]);
            const byId = new Map(
                statuses.map((status) => [status.itemId, status]),
            );
            return items.map((item) => {
                const status = byId.get(item.id);
                if (!status)
                    throw new Error("A saved item is missing its status.");
                return { item, status };
            });
        },
        async loadFeeds() {
            return tx.objectStore("feeds").getAll();
        },
        async loadFeed(feedId) {
            return (await tx.objectStore("feeds").get(feedId)) ?? null;
        },
        async loadFeedPreferences(feedId) {
            return (await tx.objectStore("feedUserStates").get(feedId)) ?? null;
        },
    };
}

export function createWriteAccess(
    tx: IDBPTransaction<LibrarySchema, typeof storeNames, "readwrite">,
): WriteAccess {
    return {
        ...createReadAccess(tx),
        async saveCategory(category) {
            await tx.objectStore("categories").put(category);
        },
        async removeCategory(id) {
            await tx.objectStore("categories").delete(id);
        },
        async saveAccountRecord({ account, status }) {
            if (
                account.integration !== status.integration ||
                account.accountId !== status.accountId
            )
                throw new Error("Account and status identities must match.");
            await tx.objectStore("accounts").put(account);
            await tx.objectStore("accountStatuses").put(status);
        },
        async saveItemRecord({ item, status }) {
            if (item.id !== status.itemId)
                throw new Error("Item and status identities must match.");
            await tx.objectStore("items").put(item);
            await tx.objectStore("itemStatuses").put(status);
        },
        async saveFeed(record) {
            await tx.objectStore("feeds").put(record);
        },
        async saveFeedPreferences(state) {
            await tx.objectStore("feedUserStates").put(state);
        },
        async replaceItemFeeds(itemId, feedIds) {
            const links = tx.objectStore("itemFeeds");
            for (const key of await links.index("itemId").getAllKeys(itemId))
                await links.delete(key);
            for (const feedId of new Set(feedIds))
                await links.put({ itemId, feedId });
        },
    };
}
