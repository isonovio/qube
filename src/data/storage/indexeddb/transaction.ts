import type { IDBPTransaction } from "idb";
import type { Storage } from "../access.ts";
import { trackWrites, type CommittedUpdate } from "../changes.ts";
import { createReadAccess, createWriteAccess } from "./access.ts";
import { storeNames, type LibraryDatabase, type LibrarySchema } from "./schema.ts";

async function complete<T>(tx: IDBPTransaction<LibrarySchema, typeof storeNames, "readonly" | "readwrite">, operation: () => Promise<T>): Promise<T> {
    void tx.done.catch(() => {});
    try {
        const result = await operation();
        await tx.done;
        return result;
    } catch (error) {
        try {
            tx.abort();
        } catch {}
        await tx.done.catch(() => {});
        throw error;
    }
}

export function createStorage(db: LibraryDatabase): Storage {
    const listeners = new Set<(update: CommittedUpdate) => void>();
    return {
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        async revision() {
            return (await db.get("metadata", "revision")) ?? 0;
        },
        snapshot() {
            const tx = db.transaction(storeNames, "readonly");
            const access = createReadAccess(tx);
            return complete(tx, async () => {
                const [revision, items, feeds, accounts, categories] = await Promise.all([
                    tx.objectStore("metadata").get("revision"),
                    access.loadItemRecords(),
                    access.loadFeeds(),
                    access.loadAccountRecords(),
                    access.loadCategories(),
                ]);
                return { revision: revision ?? 0, items, feeds, accounts, categories };
            });
        },
        read(operation) {
            const tx = db.transaction(storeNames, "readonly");
            return complete(tx, () => operation(createReadAccess(tx)));
        },
        async write(operation) {
            const tx = db.transaction(storeNames, "readwrite");
            const tracked = trackWrites(createWriteAccess(tx));
            const committed = await complete(tx, async () => {
                const result = await operation(tracked.access);
                const revision = ((await tx.objectStore("metadata").get("revision")) ?? 0) + 1;
                await tx.objectStore("metadata").put(revision, "revision");
                return { result, update: tracked.committed(revision) };
            });
            for (const listener of listeners) {
                try {
                    listener(structuredClone(committed.update));
                } catch (cause) {
                    console.error("Committed update listener failed", cause);
                }
            }
            return committed.result;
        },
    };
}
