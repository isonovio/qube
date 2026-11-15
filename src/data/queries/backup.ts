import type { Storage } from "../storage/access.ts";
import type { BackupRecord } from "../backup/format.ts";

export function captureLibrary(storage: Storage): Promise<BackupRecord[]> {
    return storage.read(async (access) => {
        const [items, feeds, categories, accounts] = await Promise.all([
            access.loadItemRecords(),
            access.loadFeeds(),
            access.loadCategories(),
            access.loadAccountRecords(),
        ]);
        const preferences = await Promise.all(
            feeds.map((feed) => access.loadFeedPreferences(feed.id)),
        );
        const records: BackupRecord[] = [];
        for (const { item, status } of items) {
            records.push(
                { collection: "items", id: item.id, value: item },
                { collection: "itemStatuses", id: item.id, value: status },
            );
        }
        for (const [index, feed] of feeds.entries()) {
            const status = preferences[index];
            if (!status)
                throw new Error("Cannot back up a feed without its status.");
            records.push(
                {
                    collection: "feeds",
                    id: feed.id,
                    value: { feed: feed.data, fetchedAt: feed.fetchedAt },
                },
                { collection: "feedStatuses", id: feed.id, value: status },
            );
        }
        for (const category of categories)
            records.push({
                collection: "categories",
                id: category.id,
                value: category,
            });
        for (const { account, status } of accounts) {
            const id = JSON.stringify([account.integration, account.accountId]);
            records.push(
                { collection: "accounts", id, value: account },
                { collection: "accountStatuses", id, value: status },
            );
        }
        return records;
    });
}
