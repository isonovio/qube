import { migrateAccounts } from "./migrate-accounts.ts";
import { migrateFeeds } from "./migrate-feeds.ts";
import { migrateItems } from "./migrate-items.ts";
import { openDB, type IDBPDatabase, type IDBPTransaction } from "idb";
import type { LibraryDatabase, LibrarySchema } from "./schema.ts";

export async function openLibrary(name: string = "qube"): Promise<LibraryDatabase> {
    let unsupportedVersion: number | undefined;
    let migrationError: unknown;
    const db = await openDB<LibrarySchema>(name, 10, {
        upgrade(database, oldVersion, _newVersion, transaction) {
            void transaction.done.catch(() => {});
            if (oldVersion !== 0 && oldVersion !== 6 && oldVersion !== 7 && oldVersion !== 8 && oldVersion !== 9) {
                unsupportedVersion = oldVersion;
                transaction.abort();
                return;
            }
            database.createObjectStore("metadata");
            if (oldVersion === 9) return;
            if (oldVersion === 0 || oldVersion === 6) {
                const items = database.createObjectStore("itemRecords");
                items.createIndex("publishedAt", "metadata.publishedAt");
            }
            if (oldVersion !== 8) database.createObjectStore("feedRecords");
            database.createObjectStore("accountRecords");
            if (oldVersion !== 0) {
                const db = database as unknown as IDBPDatabase;
                const tx = transaction as unknown as IDBPTransaction<unknown, string[], "versionchange">;
                const migrate = async () => {
                    if (oldVersion === 6) await migrateItems(db, tx);
                    if (oldVersion < 8) await migrateFeeds(db, tx);
                    await migrateAccounts(db, tx);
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
        },
    }).catch((error: unknown) => {
        if (unsupportedVersion !== undefined) {
            throw new Error(
                `Database version ${unsupportedVersion} requires the previous migration-capable build. This build supports versions 6–10. Your saved data has not been changed.`,
            );
        }
        if (migrationError) throw new Error("Library migration failed. Your saved data has not been changed.", { cause: migrationError });
        throw error;
    });
    db.addEventListener("versionchange", () => db.close());
    return db;
}
