import type { Storage } from "../storage/access.ts";
import { openLibrary } from "../storage/indexeddb/create.ts";
import { createStorage } from "../storage/indexeddb/transaction.ts";

let connection: Promise<Storage> | undefined;

export function libraryStorage(): Promise<Storage> {
    connection ??= openLibrary().then((db) => {
        db.addEventListener("versionchange", () => { connection = undefined; });
        db.addEventListener("close", () => { connection = undefined; });
        return createStorage(db);
    }).catch((error) => {
        connection = undefined;
        throw error;
    });
    return connection;
}
