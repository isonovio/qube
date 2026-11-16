import { itemKey } from "../models/item.ts";
import type { Storage } from "./access.ts";

export type StorageChanges = {
    itemIds: Set<string>;
    feeds: boolean;
    categories: boolean;
    accounts: boolean;
};

export function emptyChanges(): StorageChanges {
    return {
        itemIds: new Set(),
        feeds: false,
        categories: false,
        accounts: false,
    };
}

export function observeStorage(storage: Storage, changed: (changes: StorageChanges) => void): Storage {
    return {
        read: storage.read.bind(storage),
        async write(operation) {
            const changes = emptyChanges();
            const result = await storage.write((access) =>
                operation({
                    ...access,
                    async saveAccountRecord(record) {
                        await access.saveAccountRecord(record);
                        changes.accounts = true;
                    },
                    async replaceItemFeeds(itemId, feedIds) {
                        await access.replaceItemFeeds(itemId, feedIds);
                        changes.itemIds.add(itemId);
                    },
                    async saveItemRecord(record) {
                        await access.saveItemRecord(record);
                        changes.itemIds.add(itemKey(record.identity));
                    },
                    async saveFeed(record) {
                        await access.saveFeed(record);
                        changes.feeds = true;
                    },
                    async saveFeedPreferences(state) {
                        await access.saveFeedPreferences(state);
                        changes.feeds = true;
                    },
                    async saveCategory(category) {
                        await access.saveCategory(category);
                        changes.categories = true;
                    },
                    async removeCategory(id) {
                        await access.removeCategory(id);
                        changes.categories = true;
                    },
                }),
            );
            changed(changes);
            return result;
        },
    };
}
