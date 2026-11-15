import type { IDBPTransaction } from "idb";
import type { Storage } from "../access.ts";
import { createReadAccess, createWriteAccess } from "./access.ts";
import {
    storeNames,
    type LibraryDatabase,
    type LibrarySchema,
} from "./schema.ts";

async function complete<T>(
    tx: IDBPTransaction<
        LibrarySchema,
        typeof storeNames,
        "readonly" | "readwrite"
    >,
    operation: () => Promise<T>,
): Promise<T> {
    // Observe aborts immediately while the operation's own requests are still pending.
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
    return {
        read(operation) {
            const tx = db.transaction(storeNames, "readonly");
            return complete(tx, () => operation(createReadAccess(tx)));
        },
        write(operation) {
            const tx = db.transaction(storeNames, "readwrite");
            return complete(tx, () => operation(createWriteAccess(tx)));
        },
    };
}
