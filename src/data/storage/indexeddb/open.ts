import { openDB } from "idb";

import type { RecordMigration } from "#src/data/library/record-migration.ts";

import { createSchema } from "./create.ts";
import { migrateIntegrationRecords } from "./migrations/integration-records.ts";
import { databaseVersion, type LibraryDatabase, type LibrarySchema } from "./schema.ts";

export async function openLibrary(name: string = "qube", migrations: readonly RecordMigration[] = []): Promise<LibraryDatabase> {
    let unsupportedVersion: number | undefined;
    const db = await openDB<LibrarySchema>(name, databaseVersion, {
        upgrade(database, oldVersion, _newVersion, transaction) {
            // The opening promise reports upgrade failures; handle the transaction rejection too.
            void transaction.done.catch(() => {});
            if (oldVersion === 0) {
                createSchema(database);
                return;
            }
            unsupportedVersion = oldVersion;
            transaction.abort();
        },
    }).catch((error: unknown) => {
        if (unsupportedVersion !== undefined) {
            throw new Error(
                `Database version ${unsupportedVersion} requires the previous migration-capable build. This build requires version ${databaseVersion}. Your saved data has not been changed.`,
            );
        }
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
