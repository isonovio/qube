import { migrateFeeds } from "./migrate-feeds.ts";
import { migrateItems } from "./migrate-items.ts";
import { openDB, type IDBPDatabase, type IDBPTransaction } from "idb";
import type { LibraryDatabase, LibrarySchema } from "./schema.ts";

export async function openLibrary(name: string = "qube"): Promise<LibraryDatabase> {
    let unsupportedVersion: number | undefined;
    let migrationError: unknown;
    const db = await openDB<LibrarySchema>(name, 8, {
        upgrade(database, oldVersion, _newVersion, transaction) {
            void transaction.done.catch(() => {});
            if (oldVersion !== 0 && oldVersion !== 6 && oldVersion !== 7) {
                unsupportedVersion = oldVersion;
                transaction.abort();
                return;
            }
            if (oldVersion !== 7) {
                const items = database.createObjectStore("itemRecords");
                items.createIndex("publishedAt", "metadata.publishedAt");
            }
            database.createObjectStore("feedRecords");
            if (oldVersion === 6 || oldVersion === 7) {
                const db = database as unknown as IDBPDatabase;
                const tx = transaction as unknown as IDBPTransaction<unknown, string[], "versionchange">;
                const migrate = async () => {
                    if (oldVersion === 6) await migrateItems(db, tx);
                    await migrateFeeds(db, tx);
                };
                void migrate().catch((cause) => {
                    migrationError = cause;
                    try {
                        transaction.abort();
                    } catch {}
                });
                return;
            }
            database.createObjectStore("categories", { keyPath: "id" });
            const links = database.createObjectStore("itemFeeds", {
                keyPath: ["itemId", "feedId"],
            });
            links.createIndex("itemId", "itemId");
            links.createIndex("feedId", "feedId");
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
                `Database version ${unsupportedVersion} requires the previous migration-capable build. This build supports versions 6, 7 and 8. Your saved data has not been changed.`,
            );
        }
        if (migrationError) throw new Error("Library migration failed. Your saved data has not been changed.", { cause: migrationError });
        throw error;
    });
    db.addEventListener("versionchange", () => db.close());
    return db;
}
