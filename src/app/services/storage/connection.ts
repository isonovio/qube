import type { RecordMigration } from "../../../data/library/record-migration.ts";
import type { Storage } from "../../../data/library/access.ts";
import { openLibrary } from "../../../data/storage/indexeddb/open.ts";
import { createStorage } from "../../../data/storage/indexeddb/storage.ts";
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
