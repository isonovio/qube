import type { IDBPTransaction, StoreNames } from "idb";
import type { LibrarySchema } from "./schema.ts";

export async function migrateItemStates(transaction: IDBPTransaction<LibrarySchema, StoreNames<LibrarySchema>[], "versionchange">): Promise<void> {
    let cursor = await transaction.objectStore("itemStatuses").openCursor();
    while (cursor) {
        const { watched, ignored, ...status } = cursor.value as unknown as { itemId: string; watched: boolean; ignored: boolean };
        if (typeof watched !== "boolean" || typeof ignored !== "boolean") throw new Error("Invalid legacy item status. Database upgrade was cancelled.");
        await cursor.update({ ...status, state: ignored ? "ignored" : watched ? "watched" : "unwatched" });
        cursor = await cursor.continue();
    }
}
