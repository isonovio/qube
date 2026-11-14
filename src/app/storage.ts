import { observeStorage, type StorageChanges } from "../storage/changes.ts";
import type { Storage } from "../storage/access.ts";
import { openLibrary } from "../storage/indexeddb/create.ts";
import { createStorage } from "../storage/indexeddb/transaction.ts";

const listeners = new Set<(changes: StorageChanges) => void>();

export function subscribeLibraryChanges(listener: (changes: StorageChanges) => void): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

let connection: Promise<Storage> | undefined;

export function libraryStorage(): Promise<Storage> {
    connection ??= openLibrary().then((db) => {
        db.addEventListener("versionchange", () => { connection = undefined; });
        db.addEventListener("close", () => { connection = undefined; });
        return observeStorage(createStorage(db), (changes) => { for (const listener of listeners) listener(changes); });
    }).catch((error) => {
        connection = undefined;
        throw error;
    });
    return connection;
}
