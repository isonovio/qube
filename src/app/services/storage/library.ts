import {
    observeStorage,
    type StorageChanges,
} from "../../../data/storage/changes.ts";
import type { Storage } from "../../../data/storage/access.ts";
import { openLibrary } from "../../../data/storage/indexeddb/create.ts";
import { createStorage } from "../../../data/storage/indexeddb/transaction.ts";

const listeners = new Set<(changes: StorageChanges) => void>();

export function subscribeLibraryChanges(
    listener: (changes: StorageChanges) => void,
): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

let channel: BroadcastChannel | undefined;

function publish(changes: StorageChanges): void {
    for (const listener of listeners) {
        try {
            listener(changes);
        } catch (cause) {
            console.error("Library change listener failed", cause);
        }
    }
}

export function startStorageNotifications(): () => void {
    channel = new BroadcastChannel("qube:commits");
    channel.onmessage = (event: MessageEvent<StorageChanges>) => {
        const changes = event.data;
        if (
            !(changes?.itemIds instanceof Set) ||
            ![...changes.itemIds].every((id) => typeof id === "string") ||
            typeof changes.feeds !== "boolean" ||
            typeof changes.categories !== "boolean" ||
            typeof changes.accounts !== "boolean"
        )
            return;
        publish(changes);
    };
    return () => {
        channel?.close();
        channel = undefined;
    };
}

let connection: Promise<Storage> | undefined;

export function libraryStorage(): Promise<Storage> {
    connection ??= openLibrary()
        .then((db) => {
            db.addEventListener("versionchange", () => {
                connection = undefined;
            });
            db.addEventListener("close", () => {
                connection = undefined;
            });
            return observeStorage(createStorage(db), (changes) => {
                publish(changes);
                try {
                    channel?.postMessage(changes);
                } catch (cause) {
                    console.error("Library notification failed", cause);
                }
            });
        })
        .catch((error) => {
            connection = undefined;
            throw error;
        });
    return connection;
}
