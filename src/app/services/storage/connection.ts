import type { Storage } from "#src/data/library/access.ts";
import type { RecordMigration } from "#src/data/library/record-migration.ts";
import { openLibrary } from "#src/data/storage/indexeddb/open.ts";
import { createStorage } from "#src/data/storage/indexeddb/storage.ts";

import { type CommitListener, createCommitNotifications } from "./notifications.ts";

export interface StorageConnection {
    storage(): Promise<Storage>;
    // Commits from this dashboard and from other tabs, in revision order when none is missed.
    subscribe(listener: CommitListener): () => void;
    start(): void;
    dispose(): void;
}

export function createStorageConnection(migrations: readonly RecordMigration[]): StorageConnection {
    let opening: Promise<Storage> | undefined;
    const notifications = createCommitNotifications(storage);

    function storage(): Promise<Storage> {
        opening ??= openLibrary("qube", migrations)
            .then((db) => {
                const opened = createStorage(db);
                const unsubscribe = opened.subscribe(notifications.publish);
                function closed(): void {
                    unsubscribe();
                    opening = undefined;
                }
                db.addEventListener("versionchange", closed);
                db.addEventListener("close", closed);
                return opened;
            })
            .catch((error) => {
                opening = undefined;
                throw error;
            });
        return opening;
    }

    return { storage, subscribe: notifications.subscribe, start: notifications.start, dispose: notifications.dispose };
}
