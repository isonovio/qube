import { openDB } from "idb";
import type { LibraryDatabase, LibrarySchema } from "./schema.ts";

export async function openLibrary(name: string = "qube"): Promise<LibraryDatabase> {
    const db = await openDB<LibrarySchema>(name, 1, {
        upgrade(database) {
            const items = database.createObjectStore("items", { keyPath: "id" });
            items.createIndex("publishedAt", "metadata.publishedAt");
            database.createObjectStore("feeds", { keyPath: "id" });
            const links = database.createObjectStore("itemFeeds", { keyPath: ["itemId", "feedId"] });
            links.createIndex("itemId", "itemId");
            links.createIndex("feedId", "feedId");
            database.createObjectStore("itemStatuses", { keyPath: "itemId" });
            database.createObjectStore("feedUserStates", { keyPath: "feedId" });
        },
    });
    db.addEventListener("versionchange", () => db.close());
    return db;
}
