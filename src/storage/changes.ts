import type { Storage } from "./access.ts";

export type StorageChanges = { itemIds: Set<string>; feeds: boolean; categories: boolean };

export function emptyChanges(): StorageChanges {
    return { itemIds: new Set(), feeds: false, categories: false };
}

export function observeStorage(storage: Storage, changed: (changes: StorageChanges) => void): Storage {
    return {
        read: storage.read.bind(storage),
        async write(operation) {
            const changes = emptyChanges();
            const result = await storage.write((access) => operation({
                ...access,
                async saveItemRecord(record) {
                    await access.saveItemRecord(record);
                    changes.itemIds.add(record.item.id);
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
            }));
            changed(changes);
            return result;
        },
    };
}
