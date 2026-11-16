import { feedKey } from "../models/feed.ts";
import { itemKey } from "../models/item.ts";
import type { Storage } from "../storage/access.ts";
import type { BackupRecord } from "../backup/format.ts";

export function captureLibrary(storage: Storage): Promise<BackupRecord[]> {
    return storage.read(async (access) => {
        const [items, feeds, categories, accounts] = await Promise.all([access.loadItemRecords(), access.loadFeeds(), access.loadCategories(), access.loadAccountRecords()]);
        const records: BackupRecord[] = [];
        for (const record of items) {
            records.push({ collection: "itemRecords", id: itemKey(record.identity), value: record });
        }
        for (const feed of feeds) records.push({ collection: "feedRecords", id: feedKey(feed.identity), value: feed });
        for (const category of categories)
            records.push({
                collection: "categories",
                id: category.id,
                value: category,
            });
        for (const { account, status } of accounts) {
            const id = JSON.stringify([account.integration, account.accountId]);
            records.push({ collection: "accounts", id, value: account }, { collection: "accountStatuses", id, value: status });
        }
        return records;
    });
}
