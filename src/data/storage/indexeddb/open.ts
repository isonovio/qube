import type { RecordMigration } from "../../library/record-migration.ts";
import { migrateIntegrationRecords } from "./migrations/integration-records.ts";
import { openDB } from "idb";
import { createSchema } from "./create.ts";
import { supportsVersion, upgradeLibrary } from "./migrations/upgrade.ts";
import { databaseVersion, type LibraryDatabase, type LibrarySchema } from "./schema.ts";

export async function openLibrary(name: string = "qube", migrations: readonly RecordMigration[] = []): Promise<LibraryDatabase> {
    let unsupportedVersion: number | undefined;
    let migrationError: unknown;
    const db = await openDB<LibrarySchema>(name, databaseVersion, {
        upgrade(database, oldVersion, _newVersion, transaction) {
            // The opening promise reports upgrade failures; handle the transaction rejection too.
            void transaction.done.catch(() => {});
            if (oldVersion === 0) {
                createSchema(database);
                return;
            }
            if (!supportsVersion(oldVersion)) {
                unsupportedVersion = oldVersion;
                transaction.abort();
                return;
            }
            void upgradeLibrary(database, transaction, oldVersion).catch((cause) => {
                migrationError = cause;
                try {
                    transaction.abort();
                } catch {}
            });
        },
    }).catch((error: unknown) => {
        if (unsupportedVersion !== undefined) {
            throw new Error(
                `Database version ${unsupportedVersion} requires the previous migration-capable build. This build supports versions 6–${databaseVersion}. Your saved data has not been changed.`,
            );
        }
        if (migrationError) throw new Error("Library migration failed. Your saved data has not been changed.", { cause: migrationError });
        throw error;
    });
    db.addEventListener("versionchange", () => db.close());
    try {
        await migrateIntegrationRecords(db, migrations);
    } catch (cause) {
        db.close();
        throw cause;
    }
    return db;
}
