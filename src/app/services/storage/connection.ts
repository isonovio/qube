import type { Storage } from "#src/data/library/access.ts";
import type { RecordMigration } from "#src/data/library/record-migration.ts";
import { openLibrary } from "#src/data/storage/indexeddb/open.ts";
import { createStorage } from "#src/data/storage/indexeddb/storage.ts";

import { publishCommittedUpdate } from "./notifications.ts";

let migrations: readonly RecordMigration[] = [];
export function configureRecordMigrations(value: readonly RecordMigration[]): void {
    migrations = value;
}

let connection: Promise<Storage> | undefined;

export function libraryStorage(): Promise<Storage> {
    connection ??= openLibrary("qube", migrations)
        .then((db) => {
            const storage = createStorage(db);
            const unsubscribe = storage.subscribe(publishCommittedUpdate);
            function closed(): void {
                unsubscribe();
                connection = undefined;
            }
            db.addEventListener("versionchange", closed);
            db.addEventListener("close", closed);
            return storage;
        })
        .catch((error) => {
            connection = undefined;
            throw error;
        });
    return connection;
}
