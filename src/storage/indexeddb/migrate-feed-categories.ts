import type { IDBPTransaction, StoreNames } from "idb";
import type { LibrarySchema } from "./schema.ts";

export async function migrateFeedCategories(transaction: IDBPTransaction<LibrarySchema, StoreNames<LibrarySchema>[], "versionchange">): Promise<void> {
    const ids = new Map<string, string>();
    let cursor = await transaction.objectStore("feedUserStates").openCursor();
    while (cursor) {
        const { categories, ...preferences } = cursor.value as unknown as Omit<LibrarySchema["feedUserStates"]["value"], "categoryId"> & { categories: string[] };
        if (!Array.isArray(categories) || categories.some((name) => typeof name !== "string")) throw new Error("Invalid saved feed categories.");
        let categoryId: string | null = null;
        for (const value of categories) {
            const name = value.trim();
            if (!name) continue;
            const key = name.toLowerCase();
            let id = ids.get(key);
            if (!id) {
                id = crypto.randomUUID();
                ids.set(key, id);
                await transaction.objectStore("categories").put({ id, name: key === "unassigned" ? "Unassigned (imported)" : name });
            }
            categoryId ??= id;
        }
        await cursor.update({ ...preferences, categoryId });
        cursor = await cursor.continue();
    }
}
