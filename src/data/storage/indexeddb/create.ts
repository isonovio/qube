import type { LibraryDatabase } from "./schema.ts";

export function createSchema(database: LibraryDatabase): void {
    database.createObjectStore("metadata");
    database.createObjectStore("itemRecords");
    database.createObjectStore("feedRecords");
    database.createObjectStore("accountRecords");
    database.createObjectStore("categories", { keyPath: "id" });
}
