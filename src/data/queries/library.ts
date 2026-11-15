import type { Storage } from "../storage/access.ts";
import type { DataRegistry } from "../models/provider.ts";
import type { LibraryItem, LibraryFeed } from "../models/library.ts";

export async function loadLibraryItems(
    storage: Storage,
    registry: DataRegistry,
    ids?: Set<string>,
): Promise<LibraryItem[]> {
    const records = await storage.read(async (access) =>
        ids
            ? (
                  await Promise.all(
                      [...ids].map((id) => access.loadItemRecord(id)),
                  )
              ).filter((record) => record !== null)
            : access.loadItemRecords(),
    );
    return records.map(registry.projectItem);
}

export async function loadLibraryFeeds(
    storage: Storage,
    registry: DataRegistry,
): Promise<LibraryFeed[]> {
    return storage.read(async (access) =>
        Promise.all(
            (await access.loadFeeds()).map(async (record) => {
                const status = await access.loadFeedPreferences(record.id);
                if (!status)
                    throw new Error("A saved feed is missing its preferences.");
                return registry.projectFeed(record, status);
            }),
        ),
    );
}
