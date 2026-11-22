import type { RecordMigration } from "#src/data/library/record-migration.ts";
import type { LibraryDatabase } from "#src/data/storage/indexeddb/schema.ts";

export async function migrateIntegrationRecords(db: LibraryDatabase, migrations: readonly RecordMigration[]): Promise<void> {
    if (!migrations.length) return;
    const tx = db.transaction(["metadata", "itemRecords", "feedRecords", "accountRecords"], "readwrite");
    // Preserve the transformation error below while also handling transaction abort rejection.
    void tx.done.catch(() => {});
    try {
        let changed = false;
        for (const migration of migrations) {
            const key = `integration:${migration.integration}:records`;
            const previous = (await tx.objectStore("metadata").get(key)) ?? 0;
            if (previous > migration.version) throw new Error("This integration's records require a newer Qube build.");
            if (previous === migration.version) continue;
            for (const [collection, transform] of [
                ["itemRecords", migration.item],
                ["feedRecords", migration.feed],
                ["accountRecords", migration.account],
            ] as const) {
                const store = tx.objectStore(collection);
                let cursor = await store.openCursor();
                while (cursor) {
                    if (cursor.value.identity.integration === migration.integration) {
                        const value = transform(cursor.value as never);
                        if (value.identity.integration !== cursor.value.identity.integration || value.identity.id !== cursor.value.identity.id)
                            throw new Error("A record migration changed its identity.");
                        await cursor.update(value as never);
                        changed = true;
                    }
                    cursor = await cursor.continue();
                }
            }
            await tx.objectStore("metadata").put(migration.version, key);
        }
        if (changed) {
            const revision = (await tx.objectStore("metadata").get("revision")) ?? 0;
            await tx.objectStore("metadata").put(revision + 1, "revision");
        }
        await tx.done;
    } catch (cause) {
        try {
            tx.abort();
        } catch {}
        throw cause;
    }
}
