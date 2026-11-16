import type { Storage } from "../../../data/library/access.ts";
import { openLibrary } from "../../../data/storage/indexeddb/open.ts";
import { createStorage } from "../../../data/storage/indexeddb/storage.ts";
import { publishCommittedUpdate } from "./notifications.ts";

let connection: Promise<Storage> | undefined;

export function libraryStorage(): Promise<Storage> {
    connection ??= openLibrary()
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
