import { migrateItems } from "./migrate-items.ts";
import { openDB, type IDBPDatabase, type IDBPTransaction } from "idb";
import type { LibraryDatabase, LibrarySchema } from "./schema.ts";

export async function openLibrary(name: string = "qube"): Promise<LibraryDatabase> {
    let unsupportedVersion: number | undefined;
    let migrationError: unknown;
    const db = await openDB<LibrarySchema>(name, 7, {
        upgrade(database, oldVersion, _newVersion, transaction) {
            void transaction.done.catch(() => {});
            if (oldVersion !== 0 && oldVersion !== 6) {
                unsupportedVersion = oldVersion;
                transaction.abort();
                return;
            }
            const items = database.createObjectStore("itemRecords");
            items.createIndex("publishedAt", "metadata.publishedAt");
            if (oldVersion === 6) {
                void migrateItems(database as unknown as IDBPDatabase, transaction as unknown as IDBPTransaction<unknown, string[], "versionchange">).catch((cause) => {
                    migrationError = cause;
                    try {
                        transaction.abort();
                    } catch {}
                });
                return;
            }
            database.createObjectStore("categories", { keyPath: "id" });
            database.createObjectStore("feeds", { keyPath: "id" });
            const links = database.createObjectStore("itemFeeds", {
                keyPath: ["itemId", "feedId"],
            });
            links.createIndex("itemId", "itemId");
            links.createIndex("feedId", "feedId");
            database.createObjectStore("feedUserStates", { keyPath: "feedId" });
            database.createObjectStore("accounts", {
                keyPath: ["integration", "accountId"],
            });
            database.createObjectStore("accountStatuses", {
                keyPath: ["integration", "accountId"],
            });
        },
    }).catch((error: unknown) => {
        if (unsupportedVersion !== undefined) {
            throw new Error(
                `Database version ${unsupportedVersion} requires the previous migration-capable build. This build supports versions 6 and 7. Your saved data has not been changed.`,
            );
        }
        if (migrationError) throw new Error("Item migration failed. Your saved data has not been changed.", { cause: migrationError });
        throw error;
    });
    db.addEventListener("versionchange", () => db.close());
    return db;
}
