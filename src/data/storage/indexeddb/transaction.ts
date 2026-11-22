import type { IDBPTransaction } from "idb";

import type { LibrarySchema, storeNames } from "./schema.ts";

export async function completeTransaction<T>(tx: IDBPTransaction<LibrarySchema, typeof storeNames, "readonly" | "readwrite">, operation: () => Promise<T>): Promise<T> {
    // Handle early rejection; awaiting the original tx.done below still reports failure.
    void tx.done.catch(() => {});
    try {
        const result = await operation();
        await tx.done;
        return result;
    } catch (error) {
        try {
            tx.abort();
        } catch {}
        // Wait for abort without replacing the original operation error.
        await tx.done.catch(() => {});
        throw error;
    }
}
