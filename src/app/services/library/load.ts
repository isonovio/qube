import type { Storage } from "../../../data/storage/access.ts";
import type { LibraryRegistry } from "../../contracts/library-provider.ts";
import type { ItemView, FeedView } from "../../contracts/library.ts";

export async function loadLibraryItems(storage: Storage, registry: LibraryRegistry, ids?: Set<string>): Promise<ItemView[]> {
    const records = await storage.read(async (access) =>
        ids ? (await Promise.all([...ids].map((id) => access.loadItemRecord(id)))).filter((record) => record !== null) : access.loadItemRecords(),
    );
    return records.map((record) => registry.item(record));
}

export async function loadLibraryFeeds(storage: Storage, registry: LibraryRegistry): Promise<FeedView[]> {
    return storage.read(async (access) => (await access.loadFeeds()).map((record) => registry.projectFeed(record)));
}
