import { openDB } from "idb";
import type { LibraryDatabase, LibrarySchema } from "./schema.ts";
import { migrateItemStates } from "./migrate-item-states.ts";

export async function openLibrary(name: string = "qube"): Promise<LibraryDatabase> {
    let unsupportedVersion: number | undefined;
    let migrationError: unknown;
    const db = await openDB<LibrarySchema>(name, 5, {
        upgrade(database, oldVersion, _newVersion, transaction) {
            if (oldVersion === 4) {
                void transaction.done.catch(() => {});
                void migrateItemStates(transaction).catch((error: unknown) => {
                    migrationError = error;
                    transaction.abort();
                });
                return;
            }
            if (oldVersion !== 0) {
                unsupportedVersion = oldVersion;
                void transaction.done.catch(() => {});
                transaction.abort();
                return;
            }
            const items = database.createObjectStore("items", { keyPath: "id" });
            items.createIndex("publishedAt", "metadata.publishedAt");
            database.createObjectStore("feeds", { keyPath: "id" });
            const links = database.createObjectStore("itemFeeds", { keyPath: ["itemId", "feedId"] });
            links.createIndex("itemId", "itemId");
            links.createIndex("feedId", "feedId");
            database.createObjectStore("itemStatuses", { keyPath: "itemId" });
            database.createObjectStore("feedUserStates", { keyPath: "feedId" });
            database.createObjectStore("accounts", { keyPath: ["integration", "accountId"] });
            database.createObjectStore("accountStatuses", { keyPath: ["integration", "accountId"] });
        },
    }).catch((error: unknown) => {
        if (migrationError) throw migrationError;
        if (unsupportedVersion !== undefined) {
            throw new Error(`Database version ${unsupportedVersion} requires the previous migration-capable build. This build supports version 5 and upgrades version 4. Your saved data has not been changed.`);
        }
        throw error;
    });
    db.addEventListener("versionchange", () => db.close());
    return db;
}
